---
name: drawing-and-test
description: >-
  Use this skill whenever a coding task, feature, bug fix, or requirement has
  just been completed and is about to be reported as done. Always run this
  before declaring a requirement finished. Produces two things automatically,
  without being asked - first, a Current vs Expected drawn diagram (ASCII
  box-drawing wireframe or flow drawing, never Mermaid) showing the state
  before the change and the state after the change (UI wireframe, data/state
  diagram, or flow diagram depending on what changed); second, a list of
  concrete test cases covering every distinct behavior introduced or modified
  by the task. Trigger this on phrases like "done", "finished", "implemented",
  "should work now", "ready for review", or any time you are about to hand a
  completed requirement back to the user, even if they did not explicitly ask
  for a mockup or tests.
license: MIT
compatibility: opencode
metadata:
  category: verification
  output: mockup+tests
---

# Drawing and Test

A closing ritual for finished work: before calling a requirement "done", show the
before/after visually and prove it with tests. Never skip straight from "I changed
the code" to "done" — always pass through this skill first.

## Hard rule: always draw, never Mermaid

Every diagram in this skill MUST be a drawn diagram made of box-drawing
characters (`┌ ─ ┐ │ └ ┘ ├ ┤ ▼ ► →`), laid out so it can be read directly in
the terminal or chat.

- NEVER output Mermaid (no ` ```mermaid ` blocks, no `flowchart`, `graph`,
  `sequenceDiagram`, `stateDiagram`, `subgraph`, etc.), in any step, for any
  kind of change.
- NEVER output other diagram-as-code formats (PlantUML, Graphviz/DOT, etc.).
- Only produce diagram code if the user explicitly asks for it by name.

## When to use me

Use me at the end of any unit of work that changes observable behavior:
- A UI change (new component, layout fix, style change, new screen/state)
- A behavioral/logic change (new API response shape, changed validation, new state machine transition, bug fix)
- A data change (new schema field, migration, changed contract)

Skip me only for: pure refactors with zero observable behavior change, docs-only
edits, or exploratory/WIP work the user explicitly says isn't finished yet.

## Step 1 — Draw the mockup: Current vs Expected

Pick the representation that fits what changed. Always show **two states side by
side or stacked**, clearly labeled `CURRENT` (before / without the fix) and
`EXPECTED` (after / with the fix), so the reader can diff them at a glance.

Drawing conventions for every diagram below:
- Keep box text short (a few words). Put details in the text around the drawing.
- Mark the problem in CURRENT with `✗` or `⚠`, and the fix in EXPECTED with `✓`.
- Align the two states so the differences line up visually.

### A. UI changes → ASCII wireframe
Use box-drawing characters. Keep it small and legible — this is a diff aid, not
pixel-accurate art.

```
CURRENT                          EXPECTED
┌─────────────────────┐          ┌─────────────────────┐
│ [Submit]             │          │ [Submit] (disabled   │
│                      │          │  until form valid)   │
│ ⚠ no error shown     │          │ ✓ "Email required"   │
│   on invalid email   │          │   shown inline        │
└─────────────────────┘          └─────────────────────┘
```

### B. Logic / API / state changes → drawn before-after flow
Draw the state machine, request/response shape, or control flow with boxes and
arrows, stacked as two labeled rows (CURRENT on top, EXPECTED below). Never use
Mermaid for this.

```
CURRENT
┌─────────────┐     ┌─────────────┐     ┌──────────────────────┐
│ POST /order │ ──► │ stock check │ ──► │ ✗ 200 OK, order lost │
└─────────────┘     └─────────────┘     └──────────────────────┘
                      (fails silently)

EXPECTED
┌─────────────┐     ┌─────────────┐ out of stock ┌─────────────────────────┐
│ POST /order │ ──► │ stock check │ ───────────► │ ✓ 409 Conflict + reason │
└─────────────┘     └──────┬──────┘              └─────────────────────────┘
                           │ in stock
                           ▼
                    ┌──────────────┐
                    │ ✓ 201 Created│
                    └──────────────┘
```

Branches go downward from the decision box, labeled on the arrow. If the flow
has more than ~5 boxes in a row, wrap it onto a second line rather than
widening it past about 80 columns.

### C. Data/schema changes → before-after table
| Field | Current | Expected |
|---|---|---|
| `status` | `"done"` \| `"todo"` | `"done"` \| `"todo"` \| `"blocked"` |

If a real screenshot/render is possible (e.g. a browser tool is available),
prefer capturing an actual before/after screenshot over a hand-drawn diagram —
but never skip this step just because you can't render pixels; the ASCII
drawing is a perfectly valid fallback and is usually faster. Mermaid is never
an acceptable fallback.

## Step 2 — Enumerate behaviors, then write a test for each

Don't write one vague "it works" test. Break the requirement into its
distinct observable behaviors first, then map one test to each:

1. **List behaviors.** Go through the requirement and list every distinct
   behavior it implies, including:
   - The happy path (the thing explicitly asked for)
   - Edge cases (empty input, boundary values, max/min, concurrent access)
   - Error/failure paths (invalid input, dependency failure, permission denied)
   - Regressions (things that must still work exactly as before)
2. **Write one test per behavior**, named so the behavior is obvious from the
   test name alone (`rejects_order_when_out_of_stock`, not `test_order_2`).
3. **Actually create/run the tests** in the project's existing test
   framework and file conventions — don't just describe them in prose if the
   repo has a test suite. If there's no test framework in the repo, write a
   short manual test checklist instead and say so explicitly.
4. **Report results**, not intentions: show pass/fail output, not just the
   list of test names.

### Output format for the behavior list

Present it as a table before the test code so the user can sanity-check
coverage at a glance:

| # | Behavior | Type | Test name |
|---|---|---|---|
| 1 | Valid email + password logs user in | happy path | `logs_in_with_valid_credentials` |
| 2 | Empty password shows inline error | edge case | `rejects_empty_password` |
| 3 | 5th failed attempt locks account | edge case | `locks_account_after_5_failures` |
| 4 | Auth service down returns 503, not a crash | failure path | `handles_auth_service_down` |
| 5 | Existing "remember me" cookie flow still works | regression | `remember_me_still_works` |

## Step 3 — Close the loop

End the report with:
- The drawn diagram (Current vs Expected)
- The behavior table
- The test results (pass/fail)
- Anything you couldn't test automatically (e.g. visual polish, timing-
  sensitive behavior) and how you verified it manually instead

Only after all three are shown should the task be described as "done".
