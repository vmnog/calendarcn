# Design foundations

Milestone: 1 · v0.2
Status: needs-triage
Blocked by: none
Blocks: every ticket that changes what a person sees

## What

CalendarCN has screens but no design brief and no foundations page, so the design gate has
nothing to draw against. This ticket **imports** the foundations that already live in code; it
does not invent a new look.

- Create the Paper file "CalendarCN" (Needles team) with the pages Foundations, Explorations,
  Proposed, one page per flow, and 99 · Archive.
- Draw the Foundations page from `src/app/globals.css` (light and dark tokens), the event colour
  map, the type scale, radius, spacing and lucide-react icons as the code uses them today.
- Write `DESIGN.md` at the repo root: product, voice, mood (Notion Calendar is the reference),
  constraints (shadcn core registry, Tailwind 4 tokens).
- Fill the config fields that say `set by design-foundations/01` in `docs/agents/domino-agents.md`
  (Design → File, Foundations page, Brief, Brand assets) in the same change.

Follow FOUNDATIONS.md of the domino-agents skill.
