# Repository Guidelines

## Game Scope

Build a browser-based pixel-art tower defense game for friends. Keep deployment private. Start with single-player. Before each run, the player chooses a six-character squad from the roster selected by the owner. Players spend gold to deploy characters off the fixed enemy paths. Support individual character upgrades, squad synergies, and roguelike bonuses during a run.

## Architecture and Verification

Use Phaser, TypeScript, Vite, and Vitest. Separate simulation from rendering. Define characters as data. Use `src/`, `tests/*.test.ts`, and `public/assets/`. Use two spaces, PascalCase classes, and camelCase functions and variables. Add regression tests for fixes. Run checks locally. Keep GitHub Actions disabled to conserve minutes.

Use focused imperative commits. PRs should explain changes, link issues, report checks, and show visible changes with screenshots.

## Agent Roles

Astra (`gpt-6.3-astra`) orchestrates the work, writes plans, owns integration, and reviews diffs and test results. For now, use one Sol implementation worker (`gpt-6.2-sol`, high reasoning). Once the owner enables parallel local work, Astra may also assign one Terra worker (`gpt-6.1-terra`, high reasoning) to independent UI and visual QA. Locally, cap concurrency at one Sol and one Terra. External collaborators do not count toward local slots. Workers may never delegate.

Conserve the five-hour budget. Assign disjoint files, acceptance criteria, and checks. Workers report changes, results, and reasons for skipped checks.

## Shell Output

Prefer `rg` and `rg --files`. Keep routine output concise and inspect relevant diffs. Save verbose build and test output to logs, preserving the command's exit status. Follow repository rules for log location and retention, review complete summaries, and report results, log paths, and relevant errors. Never truncate running builds or tests or use partial output to confirm success. Read complete output when needed.

## Waiting Policy

After delegation, do only required independent work, then block with `wait_agent(timeout_ms=900000)`. Repeat silently on timeout. Skip polling, progress requests, speculative work, and unnecessary calls. Resume only for completion, an actionable blocker, or user input. Start dependent work once required results arrive.

## Public Repository Safety

Never dump the environment or credentials. Keep personal information, private artwork, player data, machine-specific paths, tokens, and deployment secrets out of commits and logs. Use a GitHub noreply email. Work on feature branches linked to GitHub Issues. Review staged diffs and commit metadata, scan for secrets before pushing, and merge only after review and passing checks.
