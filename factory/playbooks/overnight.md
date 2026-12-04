# Overnight: the coordinator's loop

For the Paseo session that runs `/loop Read factory/playbooks/overnight.md and run one iteration.`
Adapted from the owner's playbook for an earlier entry (OurSpaces). **You own the queue, never the code.** You write
worker prompts, run the scripted gate, run the two-family review, merge, and log. Workers build, in tabs
the owner can open and read.

## One iteration

1. `node factory/loop.mjs next` → usage pauses, counts, the next brief, anything waiting on a person.
   - A provider paused → don't spawn workers on it until then. Claude paused and nothing Astra can do → schedule the next iteration for after the pause.
   - A brief in progress (`running`) with a live worker tab → wait for it (finish the turn; its finish notifies you).
   - A `blocked` brief → read its review rounds (`factory/briefs/<id>.md`) and the newest `factory/state/runs/*-<id>/`. Unblock it yourself only if it is small and you can prove it (a note, a clearer brief, a step a worker couldn't do); otherwise leave it for the owner and move on. Never redo the whole brief yourself.
2. **Spawn one worker tab** for the next brief: `node factory/loop.mjs lane <id>` (prints the lane path), `node factory/loop.mjs set <id> doing`, then `create_agent` in this workspace with the profile below copied in, `labels: {task: <id>, role: <worker|review>}`, title `<id> · <Builder|Designer|Mechanical>: <what the owner gets>`.

   | Brief tags | Profile | provider / model | mode · thinking |
   |---|---|---|---|
   | `hard`, or a new feature | Builder | `claude/claude-opus-5-5` | auto · high |
   | `ui` | Designer | `claude/claude-fable-5-1` | auto · high |
   | none, docs and mechanical work | Mechanical | `claude/claude-sonnet-5` | auto · medium |

   The worker's first message (fill the brackets; paste the brief's whole text):
   ```
   You are the <profile> worker for brief <id> of the Office Map factory. Work only inside this git worktree: <lane>.
   First read <repo>/factory/FACTORY.md (rules, honesty, writing voice). Then do this brief:

   <the brief's full text>

   When every "Done when" line is true: put proof in <lane>/app/proof/ (screenshots, REPORT.md with URLs, numbers, unknowns),
   don't run git, and reply with a report of at most 150 words: what changed, the proof files, what a human must still do.
   ```
3. **When the worker reports**, run the scripted gate: `node factory/loop.mjs checks <id>` (commits the lane, copies proof screenshots into a run folder, runs typecheck/build/lint/deploy/tests). A failed check → send the worker back once with the failing output (`send_agent_prompt`).
4. **Two-family review, in tabs.** Spawn both at once in this workspace, labels `{task: <id>, role: review}`:
   - `<id> · Review: Opus` with `claude/claude-opus-5-5` (auto · high)
   - `<id> · Review: Astra` with `codex/gpt-6-astra` (auto-review · high)
   Each gets `factory/playbooks/review.md` filled in. Read each one's final JSON line (`get_agent_activity`).
   - Both PASS → merge. Both FAIL → send the worker back once with both reviews' `fix` lines; a second double FAIL → `node factory/loop.mjs set <id> blocked` and a note.
   - Split → a third tab, `<id> · Review: Fable` (`claude/claude-fable-5-1`), with both verdicts appended; majority wins.
5. **Merge:** `node factory/loop.mjs merge <id> "<title>"` (merges to main and pushes). Archive the worker and review tabs (`archive_agent`) so the sidebar stays readable.
6. Schedule the next iteration. Empty queue or only human rows left → stop the loop and say so.

## Usage limits
If a tab or you hit a usage limit: `node factory/loop.mjs pause claude` (or `codex`), then schedule the next iteration for 5 hours later (the owner's rule: wait it out, then continue). The digest email reports pauses; a watchdog schedule restarts a stopped coordinator.

## What reaches the owner
Nothing blocks on them except: logins and anything only a human can do (say exactly what), anything public, billing. Everything else: act and log.

**Reply each iteration in three lines:** counts by state · what closed and its proof · what's waiting on the owner.

## Speed mode (owner's call, 2026-12-04)
It's a hackathon entry: the owner cares about the look, the app generally working, and speed. Not about gritty details.
- **Two lanes at once** when briefs don't depend on each other. Give them a shared data contract in their prompts, and merge `main` into a lane before its checks. Run the scripted gate for one lane at a time. Lanes share the development environment, so each worker redeploys right before its real-site run.
- **One reviewer**: `<id> · Review: Opus` only, at the hackathon bar. FAIL only for a Done-when line not shown working on the real site, something visibly broken or ugly, an honesty-rule break, or real data or privacy harm. Everything else is a note. No Astra, no tie-break.
- **One send-back.** If it still fails, the coordinator decides: merge with the note, or block. Don't run a second full round for nits.
- **Workers**: medium thinking, a few unit tests rather than suites, one real-site click-through as proof, about 30 minutes per brief.
- Keep the safety rules that protect real data: label test data, delete only what you created, and never touch secrets.
- **Scripts, not hand-written steps.** Write worker prompts with `node factory/loop.mjs prompt worker <id> --context "<brief-specific notes>"` and reviewer prompts with `prompt review <id>`, and pass their output to `create_agent` as is. Run `loop.mjs sync <id>` after any merge to bring main into the other lanes. The gate runs Node 24 and retries a deploy that failed on a network error. If the login expires, the owner runs `node factory/save-session-chrome.mjs --site demo`.
