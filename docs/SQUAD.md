# Squad selection flow

Status: draft for coordinator review. This covers the screen where the player picks a squad before a run. It belongs to the squad and run progression milestone in the [roadmap](ROADMAP.md), after the first playable prototype.

## What is already decided

These points come from the [game design](GAME_DESIGN.md) and [repository guidelines](../AGENTS.md):

- The player chooses six characters before each run.
- The choices come from a roster curated by the game owner.
- Squad members are deployed with gold during the run. Choosing them costs nothing.
- The game is single-player.

Everything else here is draft behavior. Questions that need an owner decision are listed as proposals P1 to P5 under [Open decisions](#open-decisions), and the text cites them where it depends on them.

## Screen contents

- **Roster:** one card per character with its name, placeholder art, deployment cost and a selected marker.
- **Squad:** six slots, filled from first to last, with a count such as "4 of 6".
- **Details:** the stats and abilities of the character last focused or tapped.
- **Message line:** the reason an action was rejected or the run cannot start.
- **Start run:** available only when the squad is valid.
- **Back:** returns to the previous screen without starting a run.

Slot order is the order of selection and has no effect on play.

## Flow

1. The screen opens with an empty squad, or with the last squad if P4 is accepted.
2. The player selects and deselects characters in any order.
3. At six members, Start run becomes available. The run does not start by itself.
4. The player activates Start run. The squad is checked again, then passed to the new run.
5. The squad is fixed until that run ends.

### Selecting

Activating an unselected card adds that character to the first empty slot. The card shows its selected marker and the count goes up by one.

### Deselecting

Activating a selected card, or its filled slot, removes that character. Later members move up to close the gap and the count goes down by one. Activating an empty slot does nothing. No confirmation is needed because the choice is easy to restore.

### Six-member limit

A squad has exactly six members when a run starts. Fewer than six is a normal state while choosing, but the run cannot start.

With six selected, activating another card leaves the squad unchanged and shows "Squad full. Remove a character first." The game never swaps a member out automatically. Unselected cards look unavailable but can still be focused and inspected.

## Invalid states

An invalid action never changes the squad. Messages use text as well as color and clear after the next successful change.

| Situation | Result | Message |
| --- | --- | --- |
| Start with fewer than six | Stay on this screen | "Choose 2 more characters." (actual number missing) |
| Add a seventh member | Squad unchanged | "Squad full. Remove a character first." |
| Roster cannot fill a squad (P2) | Start stays unavailable | "Not enough characters to start a run." |
| Squad contains a character missing from the roster | Remove that member and keep the rest | "A character is no longer available. Choose a replacement." |
| Start activated repeatedly | Start one run and ignore the rest | None |

Under P1, a selected card toggles off when activated, so the screen has no way to add a duplicate. The squad rules should still reject one if it is submitted.

## Keyboard

The whole flow works without a pointer, and focus is always visible.

| Key | Action |
| --- | --- |
| Tab, Shift+Tab | Move between the roster, squad, Start run and Back |
| Arrow keys | Move between cards in the roster or slots in the squad, stopping at the edges |
| Enter, Space | Activate the focused card, slot or button |
| Escape | Same as Back |

- Focus starts on the first roster card. Moving focus updates the details and never changes the squad.
- Toggling a card keeps focus on it. Removing a member from a slot keeps focus on that slot, even if it is now empty.
- Start run can be focused while unavailable. Activating it then shows the reason.
- Holding a key down activates a control once.
- Count changes and messages are available to screen readers. Canvas text alone cannot do this, so the implementer needs to choose a method.

## Touch

- A tap follows the same rules as a click. It toggles the card and shows its details.
- A tap on a filled slot removes that member.
- Dragging scrolls the roster and never toggles the card under the finger.
- A second finger does not activate anything.
- Cards, slots and buttons are at least 44 by 44 CSS pixels.
- Nothing depends on hover, long press, double tap or drag and drop.
- The count, message line and Start run stay visible while the roster scrolls, including on a narrow phone screen.

With six selected, tapping an unselected card still shows its details along with the squad full message.

## Open decisions

These are proposals, not approved rules. The owner decides.

| ID | Question | Proposal | Reason | If decided otherwise |
| --- | --- | --- | --- | --- |
| P1 | Can one character fill several squad slots? | No. Six different characters. | One tap can mean add or remove, and squads stay varied. | Cards need separate add and remove controls and a copy count. |
| P2 | Who is in the roster, and how many? | Owner supplies it. At least six characters, preferably eight or more. | Six different members need six characters, and exactly six leaves no choice. | A smaller roster needs duplicates or a smaller squad. |
| P3 | Can one squad member be deployed more than once in a run? | Decide separately, with balance. This screen makes no promise either way. | It affects gold and placement, not selection. | If deployment is limited, show the limit in the details. |
| P4 | Is the last squad kept for the next run? | Yes, preselected and editable, until the page closes. | Replaying is quicker and nothing needs to be stored. | Every run starts with an empty squad. |
| P5 | Are all roster characters available from the start? | Yes. | No unlock system has been designed. | Cards need a locked state and a reason. |

P1 and P3 are different questions. P1 is about copies in the squad, and P3 is about copies on the map.

## Acceptance checks

Use eight fictional characters, A to H, as test data. Checks marked with a proposal change if that proposal is rejected.

### Squad rules, automated

Keep these rules separate from rendering, as described in the [architecture](ARCHITECTURE.md), so Vitest can cover them.

1. Selecting A in an empty squad gives a squad of A and a count of one.
2. Deselecting B from A, B, C gives A, C in that order.
3. With A to F selected, adding G is rejected and the squad is still A to F.
4. After removing F from that squad, adding G succeeds.
5. A squad with zero to five members cannot start a run. A squad with six can.
6. A submitted squad with a duplicate is rejected. (P1)
7. A roster of five cannot start a run. (P1, P2)
8. A squad containing an unknown character loses only that member.
9. Two start requests in a row create one run with the chosen six.
10. Changing the selection after a run starts does not change that run's squad.

### Browser

11. Using only the keyboard, choose six, remove one, replace it and start a run. Focus is visible throughout.
12. Holding Enter on a card toggles it once.
13. On a touch screen, choose six, try a seventh, replace a member and start a run.
14. Dragging across cards scrolls the roster and leaves the squad unchanged.
15. On a 360 by 640 CSS pixel screen, the count, message line and Start run stay visible and controls meet the minimum size.
16. Each message in the invalid states table that can be triggered appears as text and is announced by a screen reader.
17. Starting a new run from the result screen opens squad selection with the last squad selected. (P4)
18. Back and Escape leave the screen without starting a run.

## Out of scope

Synergy rules, upgrades, character stats, final art, saved squads across visits, and changes to the first playable prototype.
