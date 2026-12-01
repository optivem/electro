---
name: solve-issues
description: The issue loop for optivem/electro. It picks up the open GitHub issues, refines them (decisions written to the issues), tells the user to /clear, codes them in subagents with one commit per issue (a push to main is the live deploy), checks the responsiveness of every changed screen, closes shipped issues with a trace comment, and tells the user to /clear again. Use when the user says "solve the issues", "go through the tickets", "pick up tickets" or similar.
---

# Solve open GitHub issues

## The cycle

`/solve-issues` (refine) → `/clear` → `/solve-issues code` → `/clear` → repeat.

- **Pick the phase automatically.** With no argument, refine if any open, non-deferred issue lacks `ready-to-code`/`in-progress`. Otherwise code.
- **Issue numbers narrow the run:** `refine 2`, `code 1 2`. With numbers, touch only those issues.
- **End of every phase:** tell the user it's safe to clear, and give the literal next commands: `/clear`, then `/solve-issues code` or `/solve-issues`.

Follow the repo `CLAUDE.md` (demo constraints, domain-decision rule). Labels: `enhancement`, `bug`, `deferred`, `needs-info`, `ready-to-code`, `in-progress`. Skip `deferred` issues, with at most one line saying they were skipped.

## Token efficiency (applies throughout)

- **Use the cheapest tool that is good enough:**
  - Do small edits (1–2 files) directly in the main session, with no agent.
  - Spawn a subagent only for a whole issue or demo, one agent per demo. Independent demos run in parallel.
  - **Bundle related tickets.** When issues touch the same demo or files, depend on each other (one must land before the other), or would each repeat the same work (such as the same responsiveness pass), give them to one agent in one run. Commit them one per issue when the changes separate cleanly; otherwise make one commit that names every issue (`(#1, #2)`) and close each issue with the trace comment.
  - **Split oversized tickets.** In refine, if one agent can't build an issue without its context getting expensive (for example a new demo plus a redesign of other screens, or many screens that are each sizeable), split it into smaller self-contained issues, each with its own **Decision:**. Link them from the original, and close the original as split. In code, if an agent reports running out of room, split the remainder the same way instead of retrying the whole thing.
- **Keep the context small:**
  - Read each file once, then `Edit`; never re-`Write` a file you have already read.
  - Subagents return a report under 150 words, not their transcript.
  - **Brief agents with pointers, not content.** Give the issue number, the decision text, the allowed folder, the shared files it may read (`src/styles/base.css`, `docs/components.md`) and the gate script path. Don't paste file contents or the whole SKILL into the prompt.
  - **The main session doesn't re-review agent work.** Trust the report and check only `git status --short` / `git diff --stat` before committing. Open a file only when the report names a problem.
  - **Model choice:** use `model: "sonnet"` for mechanical tickets (copy, labels, CSS fixes, one-screen bugs). Keep the default model for new demos, redesigns and domain-heavy work.
  - **Screenshots cost tokens:** an agent looks at the 360px and 768px screenshots in light/SR only. The other variants (dark, DE, 390, 1280, landscape) are checked by the script's numeric assertions, not by eye, unless an assertion fails.
- **Use GitHub sparingly:** one `gh issue list` with `--json` and one `gh issue view` per issue. Write comments and labels in one batch at the end of a phase.

## Parallelism (only where it's safe)

- **Independent reads and `gh` calls go in one message:** the per-issue `gh issue view` calls, the `git log --grep` checks, and the label swaps.
- **Parallel agents need disjoint file sets.** Before spawning, list the paths each agent may write. Run agents in parallel only when no path overlaps; anything that touches a shared file (`src/styles/*`, `src/shell/*`, `src/registry/*`, `src/module-template/*`, `docs/*`) runs alone or is bundled with the agent that owns that file. Agents never edit outside their allowed paths. If one needs a shared change, it reports it and the main session makes it after the parallel batch.
- **Spawn the whole batch in one message** (at most 4 agents at a time) with `run_in_background: true`. While they run, the main session commits and closes the issues of agents that have already finished. It doesn't poll.
- **Commits are serial and owned by the main session:** one `gh optivem commit` at a time, with each issue's exact `--paths`. Disjoint file sets are what keep per-issue commits clean.
- **Playwright setup happens once in the main session, before spawning** (no concurrent `npm i`). Each parallel agent serves the site on its own port (`8100 + index`) and writes screenshots to its own `<scratchpad>/pw/shots/<issue>/` folder.
- **Refine stays in the main session.** It is reading and writing comments, and an agent costs more than it saves.
- **No questions:** decide everything yourself, following your recommendation (see `CLAUDE.md`).

## Phase 1: refine

1. **Collect.** Run `gh issue list --state open --limit 100 --json number,title,labels,body`, plus `gh issue view N --comments` only where there are comments.
2. **Already built?** Check `git log -E --grep="#N\b"` and the code. If it is on `main`, it is live, so close it now with a trace comment.
3. **Triage table:** already done · clear (no question) · needs a decision.
4. **Decisions: autonomous.** Decide everything yourself (domain, design, scope), following your recommendation, with no questions to the user. Stop only for something irreversible (see `CLAUDE.md`).
5. **Write up in one batch.** Each issue gets a "**Decision:**" comment (the approach in one to three lines, the date, and the responsiveness criteria below) and the `ready-to-code` label.
6. **Hand off:** "Refined #… . Safe to clear: `/clear`, then `/solve-issues code`." If no issue needed refining (all were already `ready-to-code`), skip the clear and go straight into phase 2 in this session.

## Phase 2: code

1. Run `gh issue list --label ready-to-code --json number,title,body`. Swap the label to `in-progress` on each issue being built. Also pick up `in-progress` issues whose last comment is **Paused**: resume from that comment, not from scratch. If the working tree doesn't already have the paused changes (for example on another computer), apply its patch first.
   - **Pausing:** when the user asks to pause, stop the agent and keep the label `in-progress`. Post a **Paused** comment with what is done, what is left (where to continue) and the uncommitted diff as a patch in a `<details>` block. The paused work is never committed, because a push to `main` deploys it.
2. **Build** in subagents (default isolation, never worktrees), grouped per demo and parallelised as described above. Each agent gets the issue number, its decision, its allowed paths, its port and the checks below. It does not commit.
   - **Reusable gate script:** keep a single `<scratchpad>/pw/gate.mjs` (args: `--root <repo>/dist --port N --out <folder>` and paths without a leading slash, `home` = `/`, because Git Bash mangles `/x/`) that runs every size and variant and prints only failures plus a one-line pass summary. Write it once and reuse it. Agents call it; they don't write their own.
3. **Responsiveness gate (mandatory before any commit).** Every new or changed screen and design, plus the index pages that list it, is checked with Playwright from the scratchpad, using the installed Chrome. It runs against the built app: `npm run build` first, then serve `dist/` (the gate does this with `--root`), never the Vite dev server. The repo's own `tests/smoke/` (CI, `npm test`) is a smoke check, not a replacement for this gate; nothing gate-related goes into the repo. On a new computer or a cleared scratchpad, set it up first: `cd <scratchpad>/pw && npm init -y && npm i playwright`, then launch with `chromium.launch({ channel: 'chrome' })`. No browser download is needed.
   - **Sizes and variants:** 360, 390, 768 and 1280px, phone landscape, light/dark, SR/DE.
   - **Pass criteria:**
     - no horizontal page scroll (`scrollWidth <= innerWidth`);
     - no clipped or overlapping text;
     - tables stack or scroll inside their card with nothing important hidden;
     - buttons at least 40px tall;
     - step nav usable by thumb;
     - no console errors.
   - **Screenshots:** the agent looks at the 360px and 768px screenshots itself.
   - **Behaviour:** decisions update the KPIs and audit log, and the CSV keeps its UTF-8 BOM and `;`.
   - **On failure:** fix and re-check, up to 2 rounds. If it still fails, record the blocker on the issue (`needs-info` label), leave the work uncommitted, and continue with the other issues.
4. **Commit after each issue:** `gh optivem commit --repo electro --paths "<changed paths>" [--include-untracked] --yes "<msg> (#N)"`. The push is the deploy (Cloudflare Pages → electro.optivem.com), so everything committed is live.
5. **Close** each shipped issue right after its commit, with the trace comment.
6. **Status table at the start and after every agent finishes:** show it right after spawning the batch, and again each time a subagent reports back (in any phase). Columns: issue · task (one line) · model (e.g. `opus` / `sonnet`) · status (queued / in progress / waiting on #N / done + commit / blocked) · estimated time remaining. End with a **Total remaining** line, which is the wall-clock estimate taking parallel runs into account, not the sum. Base estimates on how long finished agents took in this run (rough ranges like ~10–15 min are fine).
7. **Hand off:** one table (issue · commit · one-line solution · responsiveness result). For visual changes, add a short numbered list for the user to check on a real phone (screen · what they should see). Then: "Safe to clear: `/clear`, then `/solve-issues`."

## Closing: always with a trace comment

Use `gh issue close N --comment "..."` in this shape (English):

```
**Solved** in <short-sha>, live on electro.optivem.com.

**How it works:**
- <what a viewer now sees or does, one line each>
- <how it works underneath, only where it explains the behaviour>

**Responsiveness:** checked at 360/390/768/1280px, landscape, light/dark, SR/DE — pass.
```
