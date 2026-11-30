# domino-agents config

<!--
Written by the domino-agents setup (SETUP.md) to docs/agents/domino-agents.md.
Every `<fill: …>` is a value the setup asks for; the Coordinator refuses to run while one is left.
Edit by hand any time: the Coordinator and every session read this file fresh.
Keep the headings and the "Field:" names as they are: the skill, the role files and the memory
guard find values by them.
-->

## Project

- Name: CalendarCN
- Approver: Victor Nogueira (vmnog)
- Partners: none
- Who it serves: one maintainer; the users are React developers who install calendar blocks from the shadcn registry and read the docs at calendarcn.xyz
- Rules files: CLAUDE.md, CONTRIBUTING.md
- Glossary: none (GLOSSARY.md at the root once `/domain-modeling` creates it)
- Decision records: docs/decisions/
- Naming checker: none
- Rebuild of: none

## Talk style

- Plain: yes
- Profile: adhd
- Notes: none

## Runtime

- Agent: claude-desktop
- Reports folder: /Users/victornogueira/fun/calendarcn/.domino/reports
- Coordinator model: opus
- Session model: opus
- Model by role: grill: sonnet

## Tracker

How to call it is in docs/agents/issue-tracker.md (written by the mattpocock-skills setup, which
the approver runs as /setup-matt-pocock-skills; see SETUP.md). This
section holds only what the loop adds.

- Tool: local
- Where: .scratch/
- Milestone order: `.scratch/MILESTONES.md`, one `## <n> · <name>` per milestone in order, its done line under it; the first open one is current
- Later milestone: Later
- Ticket id: `<feature-slug>/<NN>`, the file `.scratch/<feature-slug>/issues/<NN>-<slug>.md`, e.g. design-foundations/01
- Status in progress: In Progress
- Status merged not released: On Staging
- Status released: Done
- Trusted authors: none

## Branches

- Integration: staging
- Production: main
- Branch name: `<feature-slug>-<NN>-<short-slug>`
- Merge method: squash
- Code host CLI: gh
- PR checks: CI runs the tests

## Gate

Every command runs from this folder: .

- Check: `pnpm lint && pnpm typecheck && pnpm format:check && pnpm test:unit` (in a fresh worktree run `CI=true pnpm install` and `npx fumadocs-mdx` first)
- Lint: inside Check
- More tests: `E2E_PORT=<e2e> pnpm test:e2e`, then `E2E_BASE_UI_PORT=<base-ui> BASE_UI_REGISTRY_PORT=<registry> BASE_UI_DIR=<base-ui dir> pnpm test:e2e:base-ui`; when a registry item changed, `pnpm registry:build` must leave `public/r` unchanged after commit. Build and e2e hang in the sandbox: run them outside it
- Database tests: none
- Smoke run: none
- Prompt check: none
- Dev server: `pnpm dev -p <web>`
- Own database: none

## Ports

- Session n uses: n = 1, 2, …: web and proof server 3110+n, E2E_PORT 4110+n, E2E_BASE_UI_PORT 4210+n, BASE_UI_REGISTRY_PORT 4310+n, BASE_UI_DIR `$TMPDIR/calendarcn-base-ui-s<n>`
- Shared ports: 3000 (default dev), 3100 (default E2E_PORT), 3201 (default BASE_UI_REGISTRY_PORT)

## Evidence

What the approver reviews before a merge, instead of reading code.

- Kind: video + screenshots
- Recorder: Playwright recordVideo against a production build (`pnpm build && pnpm start -p <web>`)
- Viewport: 1440 px and 375 px, each in light and dark
- Phone check: Playwright Chromium at 375 px with a phone user agent and touch
- Entry screen: the live demo at `/` for a library change; the docs page it changed for a docs change
- Folder: `.evidence/<ticket-id>/` in the worktree
- Test users: none (no sign-in)
- Test addresses: none (the app sends no email or messages)

## Design

- Tool: paper
- File: set by design-foundations/01 (a new Paper file "CalendarCN" in the Needles team)
- Explorations page: Explorations
- Flow pages: one page per flow, boards in labelled rows
- Foundations page: set by design-foundations/01
- Proposed page: Proposed
- Archive page: 99 · Archive
- Board width: 1440 (desktop) and 375 (phone)
- Board names: Screen / state — option A
- Brief: set by design-foundations/01
- Tokens file: src/app/globals.css
- Brand assets: set by design-foundations/01
- Icon set: lucide-react
- Components from: the shadcn core registry (`src/components/ui/`, never edited directly)
- External references: mobbin
  <!-- A project with screens and no brief or foundations gets a "Design foundations" ticket first (FOUNDATIONS.md). Every visible ticket is blocked by it. -->

## Keys and limits

- Keys: none (no command needs a secret today; ask the approver before adding one)
- Off limits: Vercel production settings, `src/components/ui/` (shadcn primitives), upstream repositories (shadcn-ui/ui PRs only with the approver's yes)
- Production actions: the approver runs them; agents only read production (calendarcn.xyz, the registry JSON)
- Infra autonomy: read Vercel deployments, logs and preview URLs without asking; ask first for environment variables, domains, deletes, billing and anything on main

## Release

- Staging URL: the Vercel preview of the `staging` branch (filled in after its first deploy)
- Production URL: https://calendarcn.xyz
- Release ticket: Release: next (<what is in it, in a few words>)
- Before it goes out: `pnpm registry:build` leaves `public/r` unchanged; the `release` skill's checklist
- After it goes out: `https://calendarcn.xyz/r/calendar.json` serves the new version, and a pinned `npx shadcn add` dry run fetches every item
- What holds it: early: a row whose evidence the approver OK'd counts as tested

## Memory guard

Read by the optional memory guard hook (extras/memory-guard/ in the domino-agents repository) when the approver has installed it. GB is the estimate for one new
session on this computer; one idle Claude Code session measured about 0.85 GB.

```text
limit_percent: 90
start_floor_free_percent: 25
builder_gb: 3.0
designer_gb: 2.0
other_gb: 1.5
```
