# How Kiro was used

Short version: PocketStack was built through **Kiro Crew** (a conductor bot that plans and checks, plus worker sessions that write code, run tests and drive browsers), on one machine, on 2026-12-04. The Kiro **IDE** and Kiro **CLI** were not used to build it. No **Powers** were used. The `.kiro/` folder holds real Kiro files in the current formats, and this page says which of them were exercised and which were only authored. Sources for the formats: [hooks](https://kiro.dev/docs/hooks/), [steering](https://kiro.dev/docs/steering/), [specs](https://kiro.dev/docs/specs/), [custom agents](https://kiro.dev/docs/custom-agents/configuration-reference/), [MCP](https://kiro.dev/docs/mcp/configuration/), [powers](https://kiro.dev/docs/powers/).

## Which Kiro surface, and why
| Surface | What it is (per the Kiro docs) | Used here |
|---|---|---|
| IDE | Editor with spec view, hooks panel, steering UI, Correctness (property-based testing for specs) | No |
| CLI | Terminal agent, same hooks, steering and custom agents | No |
| Web | Cloud sessions, PR feedback learning | No |
| Crew | Open-source persistent agent: chat sessions, scheduled jobs, subagents, memory and lessons, a task runner | **Yes, all of the building** |

I (a Crew worker session) wrote the files and ran the checks. The git history is one author; the commits are the work log.

## .kiro folder
| Path | Kind | Real format | Exercised? |
|---|---|---|---|
| `.kiro/steering/product.md`, `tech.md`, `structure.md` | Steering, `inclusion: always` | Yes | Written from `AGENTS.md` and `docs/`, which the Crew sessions did read every time. The `.kiro/steering` copies were added on submission day and were not loaded by the IDE. |
| `.kiro/specs/actions-builder/` | Feature spec (requirements in EARS form, design, tasks) | Yes | Written before the Actions builder code; tasks ticked as done. Drove that work. The step model has fast-check property tests (`test/actions.test.ts`). |
| `.kiro/specs/submission-hardening/` | Feature spec (requirements, design, tasks) | Yes | Written on submission day before the hardening work; tasks ticked as done. Drove that work. |
| `.kiro/specs/stack-format-v5/` | Feature spec | Yes | Written **after** the format and script language existed. It documents existing behavior and did not drive it. |
| `.kiro/hooks/*.json` | Hooks, schema `v1` | Yes (migrated from the older `.kiro.hook` shape) | Authored, not run by an IDE. The same checks ran as `.githooks/pre-commit` (lint and tests on every commit), which did run. |
| `.kiro/agents/*.md` | Custom agents (Markdown with YAML front matter) | Yes | Authored as role definitions (builder, reviewer, tester). Crew sessions played those roles, but through Crew's own agent config, not these files. |
| `.kiro/skills/*/SKILL.md` | Skills | Yes (`name`, `description`) | Same rules as the matching docs; Crew sessions read the docs directly. |
| `.kiro/settings/mcp.json` | MCP | Yes | Filesystem server entry only. The build did not depend on it. |

## Spec-driven development vs vibe coding
Most of PocketStack (the format, interpreter, editor, looks, backdrops) was built by prompt-and-check, not from specs. The pattern was: one request, a small change, `npm run check`, a browser run, a commit. That is closer to vibe coding with a strong test harness than to spec-driven work. What replaced specs was the written project memory in `docs/` and the rules in `AGENTS.md`. The final hardening pass was done spec-first, in `.kiro/specs/submission-hardening/`. The Actions builder (a visual way to build a button's script from plain steps) was also spec-first: `.kiro/specs/actions-builder/` was written before the code, drove the tasks, and was extended once during the work when a second request (open link, copy) arrived. Its model and script writer are tested with fast-check round-trip and behavior properties (`test/actions.test.ts`). The format spec was written afterward and says so in its header. Neither spec went through the Kiro IDE spec editor.

## Steering
`AGENTS.md` is the steering the build actually ran on. Examples of a rule changing the code: "never ship a native select" became `makeChoice` in `src/choice.ts` plus a lint check and `test/choice.test.ts`; "rounded corners follow the element" became a per-look audit in `scripts/verify-ui.mjs`. In Crew these start as a correction by the user, are saved as a lesson, and then become a test so they cannot regress.

## MCP
One MCP server is configured for the repo (`@modelcontextprotocol/server-filesystem`). The Crew sessions used their own tool servers (browser, memory, a work ledger) rather than this file.

## Property-based testing
`test/properties.test.ts` uses fast-check for: the parser never throws on random text; anything that parses runs and fails only with a `ScriptError`; arithmetic matches JavaScript; division by zero is a `ScriptError`; export then import gives back the same stack, as JSON and as embedded HTML. The commit that introduced them (`cb06d1d`) also fixed a crash in `hide`/`show` with no object; the commit message does not say the properties found it, so this page does not claim that. The Kiro IDE "Correctness" feature (properties derived from specs) was not used; the `stack-format-v5` spec lists the properties as requirements instead.

## Powers
None were used. The PocketStack skills in `.kiro/skills/` are plain Agent Skills, not Powers.
