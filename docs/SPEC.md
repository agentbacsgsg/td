# Briarwatch · working specification

Briarwatch is a working title. Build a single-player browser tower defense game for friends. Source is public. Keep deployment private and use original placeholders until the owner supplies a roster and publishable art.

## First playable run

[Issue #1](https://github.com/agentbacsgsg/td/issues/1) covers these acceptance criteria.

1. Open on one pixel-art forest map. Show gold, lives, wave count, deployment price and a castle at the end of a fixed route.
2. Start with gold for two pistol defenders. Click or tap grass to deploy. Reject placements on the road, outside the board, too close to another archer or beyond budget. Invalid actions preserve gold. Preview range on hover.
3. Start the first wave manually. Later waves start automatically after five unpaused seconds. Cooldowns and reloads advance during the countdown. Starting early skips the wait and preserves any remaining cooldown or reload time. Double speed affects combat only. Slimes follow the route. Defenders target enemies in range. Each kill pays gold once. Each escape costs a life once. Allow deployment during combat.
4. Support pause, resume, normal and double speed. Win after clearing wave five with lives left. Lose at zero lives. Stop combat on either result. Restart restores initial state.
5. Test combat and both outcomes in Vitest. Build for production and play both outcomes in a browser. Record results in the PR. Run checks locally to conserve GitHub Actions minutes.

## Squad milestone

Follow the [squad flow](SQUAD.md). Pick six distinct characters before combat. Each may be deployed repeatedly. Reopen the previous lineup in memory between runs. Seven placeholder defenders are available and one remains locked. Their names, art and stats are provisional. The offline build embeds code, fonts and artwork in one HTML file.

## Combat modifiers

Display one buff for the upcoming or active wave. The five waves apply armor (40% less physical damage), magic resistance (40% less magic damage), speed (+35%), health (+50%) and double quantity, in order. Buffs never stack. Show damage type, skill description, range and cooldown before deployment. The air commander starts locked. See [roster](../src/roster.ts) for provisional stats.

## Run progression

Choose a route before battle. The same map data drives the preview, road, placement exclusions, enemy movement, pulls, charges and castle location. See [maps](../src/maps.ts) for the three routes.

Deployed copies upgrade independently, up to level three. Show the price and effect before spending gold. See [upgrades](../src/upgrades.ts) for each ability and [enemies](../src/enemies.ts) for wave composition.

The last spawn of waves two and four is a boss. A boss speeds up at half health, pays 12 extra gold when killed and costs three lives on escape. If the boss dies and the player survives the wave, suspend the countdown until the player picks one of three distinct rewards. Previously chosen rewards cannot recur. A seeded draw makes choices reproducible in tests. A fresh run clears every upgrade and reward.

## Targeting

Each deployed copy attacks the first, last, strongest or weakest enemy in range. A new copy starts on first, one mode is always active and choosing the active mode again changes nothing. First and last compare distance along the route. Strength is current health plus shield. Health ties go to the enemy furthest along, then the earliest spawn. Area attacks center on the chosen target and volleys fill their slots in the same order. A v0.10.0 save with a copy whose mode was never chosen still loads, and that copy targets first. See [targeting](../src/targeting.ts).

## Selling

Selling a deployed copy returns 70% of the gold spent on it, including its own upgrades, rounded down. The rate is provisional. The panel shows the refund and asks for confirmation. The confirming press counts only after 0.7 s without another press on Sell. The request lapses 4 s after the first press, on Escape, on pause or when the game phase changes. A held key acts once. Upgrade, Sell and Done keep their places at every level. The space opens up at once. Charges, slicks and burns already in play finish normally.

## Placing and selecting

Defenders need 32 board units between them, so a click or tap closer than that to one selects the nearest instead of building. A mouse builds with one click. A touch that could build but lands within about 22 CSS px of a defender shows the defender's ghost and asks for a second tap at the same spot. The second tap counts only after 0.7 s without another. Any other action, or 4 s, drops the request. For 0.7 s after a tap closes the panel, another tap on the same spot does not build, so the rest of a double tap buys nothing. See [tap](../src/tap.ts).

## Double taps

When something that covered the battle closes, the rest of a double tap or double click does nothing. This follows a reward choice, Resume or Play again on the board, Resume run, Start run in the squad picker, a cancelled Restart and a tap that closes the reward list on a phone, unless it lands on a disabled button. For 0.7 s from that moment clicks on battle controls are dropped. Pressing during that time does not lengthen it. Pause and keyboard activation are never held back. On the board nothing is built during that time, though a defender can still be selected and the panel closed. See [panel](../src/panel.ts).

## Phone screens

A landscape screen up to 500 px high shows the board and lineup on the left and the stats, wave information, details, Start wave, Pause, speed and Restart on the right. A portrait screen up to 560 px wide is one column with Pause, speed and Restart at the bottom. In both, the page does not scroll during a battle: a selected defender's details scroll inside their own panel, and the run report sits below the battle. Upgrade, Sell and Done keep their places when waves and labels change. In landscape, a selected defender's panel takes the room of the reward and enemy information until Done, with the four target choices in one row; screens up to 340 px high keep the enemy list above the board. Portrait screens under 700 px high have 44 px Upgrade, Sell and Done buttons with the target choices directly below them; where the panel is too low for the whole row, it says that there is more below. There the save warning takes one line and screen readers still get its full text. The open reward list closes on Escape or a tap outside it, and that tap does nothing else, except on Pause. Battle controls are at least 44 px. A disabled Upgrade says why. Lineup buttons show first names and keep full names as their labels. The squad picker shows at least one whole card at 568×320 and 320×568.

## Run statistics

Victory and defeat both show a report below the battlefield with run totals and one entry per deployed copy, sold copies included. See [stats](../src/stats.ts).

- Damage counts health and shield actually removed. Overkill is excluded, and healed health counts again when removed again.
- Charges, slicks and burns credit the copy that caused them, even after it is sold. A burn belongs to the copy that last refreshed it.
- Slow time counts once per enemy at any moment, for the strongest slick. Ties go to the slick with the longest time left, then the oldest. Pull counts the path distance a surviving enemy was moved back.
- Combat time excludes pauses, countdowns and reward choices. Double speed does not change the figures.
- Copies of a character are numbered in deployment order over the run, sold ones included. The panel and the report use the same number.
- Damage per second divides by the combat time a copy was deployed. Damage per gold divides by all gold spent on it, before any refund.

## Saved runs

One unfinished run is saved in the browser. It is handed over about twice a second, when the phase changes and when the page is hidden, but if the whole browser is killed up to about a minute may be lost, because the browser decides when to write to disk. It covers the map, squad, defenders, enemies, effects in play, wave progress, timers, rewards, targeting, run statistics, gold, lives and the reward generator, so a resumed run continues exactly like an uninterrupted one. Game speed, the selected defender and an open sale request are not saved. A resumed run is paused, except in a reward choice.

The simulation converts its state to and from plain data, and [save](../src/save.ts) checks and stores it. Values that follow from others, such as a defender's stats and gold spent, are rebuilt instead of stored. Raise the save version whenever an older save could no longer continue correctly. Damaged or incompatible saves are refused with a message and are never partly loaded. Finishing or restarting removes the save. If storage is blocked or full, play continues with a warning. Accounts, cloud sync and multiple saves are out of scope.

## Later scope

Follow the [game design](GAME_DESIGN.md) for squad synergies once the owner confirms the roster. Roster, balance, reward pools and unlock rules remain open. Daily challenges are optional. Multiplayer, accounts, public hosting and leaderboards are outside the prototype.

## Collaboration

Check issues and open pull requests before editing. Coordinate via issue comments and PRs. External workers do not consume local slots. Distinguish proposals from approved decisions. Follow [repository guidelines](../AGENTS.md) and [architecture](ARCHITECTURE.md).
