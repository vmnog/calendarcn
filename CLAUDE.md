# CalendarCN — Claude Context

## Purpose

CalendarCN is an open-source React calendar component inspired by Notion Calendar. It provides day, week, month and agenda views with drag/resize interactions, multi-day events, dark mode, and keyboard shortcuts. Built with Next.js 16, React 19, Tailwind CSS 4, and shadcn/ui.

Live: https://calendarcn.xyz

## Repo Map

```
src/
├── app/                  # Next.js App Router (page.tsx is the demo around the library)
├── components/
│   ├── ui/               # shadcn/ui primitives (don't edit directly)
│   ├── calendar-provider.tsx # CalendarProvider + useCalendar — state, navigation, view sync
│   ├── calendar-app.tsx  # CalendarApp block — the live demo as one component
│   ├── time-grid.tsx     # TimeGrid — hourly grid behind DayView and WeekView
│   ├── day-view.tsx      # DayView = TimeGrid view="day"
│   ├── week-view.tsx     # WeekView = TimeGrid view="week"
│   ├── week-view-*.tsx   # Time grid parts — all-day row, grid, time axis, now line
│   ├── month-view*.tsx   # MonthView and its parts
│   ├── agenda-view.tsx   # AgendaView — the coming days' events as a list
│   ├── calendar-event-*   # Event rendering & interactions
│   ├── event-draft.tsx    # The event being created: its tinted range in each view, and its details popover
│   ├── event-*            # Context menu, detail panel, detail popover
│   ├── calendar-toaster.tsx # CalendarToaster — toasts after delete, cut and copy
│   ├── scheduling-provider.tsx # SchedulingProvider + useScheduling — marking open times, scheduling links
│   ├── availability-*.tsx # Scheduling's grid layer (time grid) and panel + hint pill (details sidebar)
│   ├── calendar-settings.tsx # CalendarSettingsDialog — Notion's settings: view, time format, theme, accounts
│   ├── event-detail-<section>.tsx # One file per details panel section (time, timezone, recurrence, participants…)
│   ├── event-detail-parts.tsx # Details panel building blocks: rows, groups, class constants, menu helpers
│   ├── calendar-sidebar.tsx # Left sidebar: mini-calendar, calendar-list, theme toggle
│   ├── details-sidebar.tsx  # Right context panel: details, search, shortcuts
│   ├── sidebar-overlay.tsx  # Sidebars as a sheet on narrow screens; sidebar color tokens
│   └── theme-*            # Dark mode provider & toggle
├── hooks/                # Custom hooks (drag, resize, all-day-resize, scroll)
│   ├── use-event-draw.ts  # Draws a new event on the time grid: press empty space and drag
│   ├── use-day-range-draw.ts # The same over whole days: all-day row and month view
│   ├── use-double-click.ts # Double-click on empty space (creates an event) vs two clicks
│   ├── use-inline-edit.ts # Inline text field: Enter commits, Escape restores
│   ├── use-hover-tooltip.ts # Open state of a tooltip shown on hover
│   └── use-field-popover.ts # Focus, blur and Escape for the details' time and date fields
└── lib/
    ├── event-utils.ts    # Event positioning & column assignment algorithms
    ├── recurrence.ts     # Repeat rules: RRULE parse/format, labels, series occurrences
    ├── time-zones.ts     # IANA zone list, offsets, zone days, wall-clock zone changes
    ├── event-selection.ts # Several selected events: select all visible, group changes, paste offsets
    ├── availability.ts   # Scheduling: merge marked times, Notion's "Would 30 min..." text
    ├── timezone-label.ts # Short time zone labels ("GMT-3 Sao Paulo")
    ├── mock-events.ts    # Sample data
    ├── time-input.ts     # Time menu options, typed times and durations, date parsing
    ├── date-query.ts     # Go to date: typed dates ("next friday", "dec 25") to a day
    ├── keyboard-shortcuts.ts # The full shortcut list: every key, grouped as Notion Calendar's
    └── utils.ts          # cn() helper
```

Key files:

- `src/components/calendar-types.ts` — **canonical type source** for shared types (events, views, settings, provider props)
- `src/components/week-view-types.ts` — component props; re-exports every shared type, so existing imports from it keep working
- `src/components/calendar-provider.tsx` — owns events, view, date and selection; adopts the mounted view's type (rule in its JSDoc)
- `src/components/time-grid.tsx` — day/week grid orchestration (days, hours, scroll buffer, drag/resize hooks)
- `src/components/calendar-app.tsx` — `CalendarApp` block: the whole live demo (sidebars, header, views, command menu, theme, .ics, shortcuts)
- `src/app/page.tsx` — demo: renders `<CalendarApp />` with the sample data, conferencing logos, avatar and links
- `src/lib/event-utils.ts` — positioning math (column assignment, positions as percentages)
- `src/hooks/use-event-drag.ts` — drag interaction (snapping, cross-day, auto-scroll)
- `src/hooks/use-event-resize.ts` — resize interaction (anchor model, edge flipping)
- `src/components/event-draft.tsx` — the draft layer: new events start as an unsaved draft (`eventDraft`), saved by their first edit (flow in `docs/architecture.md`, "Creating Events")

## Rules

### Code Style

- **No `any` types** — import or create correct types, always
- **Prefer early returns** over if/else chains or nested ternaries
- **Shared types go in `calendar-types.ts`, component props in `week-view-types.ts`** — never inline in a component
- **Never assign `ref.current` during render** — always use `useEffect`
- **Constants in ALL_CAPS** with JSDoc comments explaining purpose
- **Exhaustive hook dependencies** — use refs to break circular deps, never skip deps
- **Use `cn()` for class merging** — never string concatenation for conditional classes
- **`import type` for type-only imports** — keep runtime and type imports separate

### Naming

- Files: `kebab-case.tsx` / `.ts`
- Components: `PascalCase` functions
- Hooks: `useCamelCase` in `use-kebab-case.ts`
- Types/Interfaces: `PascalCase` (props: `ComponentNameProps`, state: `ComponentNameState`)
- Constants: `ALL_CAPS_SNAKE`
- Event color type: `EventColor` (the seven names that ship, or any name an app's CSS backs with `--event-<name>*` variables)

### Import Order

1. `"use client"` directive (if needed)
2. External libs (React, date-fns, third-party)
3. Internal: `@/lib/utils` → `@/hooks/*` → `@/components/*` → `@/lib/*`
4. Type imports with `import type` at top or grouped with their module

### Component Structure

1. `"use client"` → imports → constants → helper functions
2. Component function: props destructuring → refs → state → effects → memoized values → callbacks → JSX
3. Always type props via interface, optional with `?`

### Styling

- Tailwind utility classes for fixed styling
- Inline `style={{}}` for computed layout (top, height, left, width in px/%)
- Every color is a CSS variable, used through its Tailwind utility (`bg-calendar-menu`, `text-event`). Never type a hex, an `rgb()`, `white` or `black` into a file the registry ships: `unit/color-literals.spec.ts` fails
- The tokens and their defaults live in `registry.json` (`cssVars`); `theme-notion` and `globals.css` hold Notion Calendar's values, kept equal by `unit/theme-notion.spec.ts`. A new token goes in all three, and in `src/components/docs/theme-tokens.tsx`
- Event colors: `EVENT_COLOR_CLASSES` (`calendar-event-item.tsx`) on an element that sets its color with `resolveEventColorStyle(event, calendars)` or `getEventColorStyle(color)` (`event-utils.ts`). Never a map from color name to class: a color can be any name
- Z-index scale: events (0-2) → selected (20) → placeholder (25) → dragging (30) → toast (40) → portal (9999)

### Interactive Element Patterns (Detail Panel)

The event detail panel follows Notion Calendar's interaction patterns. Reuse these exact patterns when adding new editable fields.

**Escape rule:** Escape closes the open menu and restores the value from before it opened; hovering a row only previews it. A value commits on Enter, on click, or on blur after typing or arrow keys. Unlike Notion, Escape never commits the highlighted item. Use `closeMenuOnEscape` / `stopEscapePropagation` from `event-detail-parts.tsx` so the key never reaches the global deselect.

#### Color Tokens

The details, menus and toasts read the calendar's own tokens. Each defaults to the app's shadcn/ui token that means the same, so a plain install wears the app's theme; the Notion Calendar theme (the live demo) sets the values below. Light and dark come from the token, so a class needs no `dark:` twin.

| Role                      | Utility                                                           | Notion light / dark   |
| ------------------------- | ----------------------------------------------------------------- | --------------------- |
| Text                      | `text-calendar-detail-foreground`                                 | `#32302C` / `#D4D4D4` |
| Secondary text            | `text-calendar-detail-secondary`                                  | `#787774` / `#7F7F7F` |
| Muted text / icons        | `text-calendar-detail-muted`                                      | `#C7C5C1` / `#595959` |
| Placeholder               | `text-calendar-detail-placeholder`                                | `#ABABA9` / `#595959` |
| Divider                   | `border-calendar-detail-border`                                   | `#EEEEEE` / `#262626` |
| Hover border              | `hover:border-calendar-detail-hover-border`                       | `#E8E8E4` / `#373737` |
| Focus background          | `focus:bg-calendar-detail-focus` or `has-[:focus]:bg-…`           | `#F5F5F5` / `#242424` |
| Focus border (matches bg) | `focus:border-calendar-detail-focus` or `has-[:focus]:border-…`   | `#F5F5F5` / `#242424` |
| Menu, toast, tooltip      | `bg-calendar-menu border-calendar-menu-border`                    | `#252525`, `#303030`  |
| Menu text                 | `text-calendar-menu-foreground`, muted: `…-menu-muted-foreground` | `#FFFFFF`, `#848484`  |
| Highlighted menu item     | `bg-calendar-menu-accent text-calendar-menu-accent-foreground`    | `#303030`, `#FFFFFF`  |
| Checked, focus ring, Done | `bg-calendar-selection text-calendar-selection-foreground`        | `#3A85D3`, `#FFFFFF`  |
| Delete, Remove            | `text-calendar-danger` (filled: `bg-…` + `…-danger-foreground`)   | `#E56458`, `#FFFFFF`  |

A softer shade is the token at an opacity, not a new token: menu text is `text-calendar-menu-foreground/86` (`/80`, `/77`), a key hint `/40`, a past search result `text-calendar-detail-foreground/50`. Keep a `dark:` twin only where Notion's light and dark differ in structure, not just in color: the details' dialogs sit on the page's background in light and on the menu's surface in dark (`EVENT_DETAIL_DIALOG_CLASS` and the two constants beside it).

#### Inline Editable Input Pattern

For a text field that edits inline (the title is the one today), use `useInlineEdit` from `src/hooks/use-inline-edit.ts`. Spread its `inputProps` on the `<input>` and pass the input's ref:

```tsx
const inputRef = useRef<HTMLInputElement>(null);
const { inputProps } = useInlineEdit({
  inputRef,
  value: derivedValue, // what the field shows while it isn't being edited
  onCommit: (text) => (isValid(text) ? text : null), // null rejects and restores
  onInput: previewOnCalendar, // optional, every keystroke
  onRestore: undoPreview, // optional, after Escape or a rejected commit
});
```

It does what the hand-written handlers did: Enter commits by blurring, blur commits, Escape restores the value from focus without committing and stops the key from reaching the global deselect. The title previews with `onInput` on every keystroke; time inputs only commit on blur (mid-edit text like "3:" is invalid). Set `readOnly={!onEventChange}` on the input: without a change handler a section is read-only.

The time and date fields open a popover, so they use `useFieldPopover` from `src/hooks/use-field-popover.ts` instead. They select their text on focus with `selectInputSoon(inputRef)` from the same file; `useInlineEdit` has no option for that.

#### Editable Input Styling

Use the class constants in `src/components/event-detail-parts.tsx` instead of writing the classes out. Each reads the tokens from the table above.

| Element                                                     | Class                                                                                                                                                 |
| ----------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| Standalone input (the title)                                | `EVENT_DETAIL_INPUT_CLASS`                                                                                                                            |
| Grouped input (icon + input, or arrow + input + label)      | `EVENT_DETAIL_INPUT_GROUP_CLASS` on the wrapper, `EVENT_DETAIL_GROUPED_INPUT_CLASS` on the input                                                      |
| Dropdown trigger, clickable row                             | `EVENT_DETAIL_HOVER_BORDER_CLASS`                                                                                                                     |
| Icon button (the "..." menu): hover border blends into fill | `EVENT_DETAIL_ICON_BUTTON_CLASS`                                                                                                                      |
| Text, secondary text, muted icons, placeholders             | `EVENT_DETAIL_TEXT_CLASS`, `EVENT_DETAIL_SECONDARY_CLASS`, `EVENT_DETAIL_MUTED_CLASS`, `EVENT_DETAIL_PLACEHOLDER_CLASS`                               |
| Menus                                                       | `EVENT_DETAIL_MENU_CLASS`, `EVENT_DETAIL_MENU_ITEM_CLASS`, `EVENT_DETAIL_MENU_SHORTCUT_CLASS`, `EVENT_DETAIL_MENU_DANGER_CLASS`, `PANEL_MENU_*_CLASS` |
| Small actions (remove, previous and next), dialogs          | `EVENT_DETAIL_ACTION_CLASS`, `EVENT_DETAIL_DIALOG_CLASS`, `EVENT_DETAIL_DIALOG_BUTTON_CLASS`, `EVENT_DETAIL_DIALOG_FILL_CLASS`                        |

A grouped input's wrapper gets `onClick={() => inputRef.current?.focus()}` so clicking anywhere in it focuses the input.

### Hooks Pattern

- Store all option/prop values in refs synced via `useEffect`
- Store global event handlers (`pointermove`, `pointerup`, `pointercancel`) in refs
- Use `dragRef.current` for intermediate state, commit to React state on specific events
- Clean up listeners in `useEffect` return

## Commands

```bash
pnpm dev              # Dev server
pnpm build            # Production build
pnpm lint             # ESLint
pnpm typecheck        # TypeScript check
pnpm format           # Prettier format
pnpm format:check     # Prettier check (CI)
pnpm test:unit        # Logic tests in unit/: no build, no server, about a second
pnpm test:e2e         # Playwright e2e regression suite (e2e/, see docs/runbooks/local-development.md)
pnpm test:e2e:base-ui # Install the registry into a Base UI shadcn/ui project, build it and run e2e/base-ui/
pnpm registry:build   # Rebuild public/r from registry.json (CI fails if it's stale)
```

**Before committing:** `pnpm lint && pnpm typecheck && pnpm format:check`

CI (`.github/workflows/ci.yml`) runs lint, typecheck, unit tests, format check and build, plus `pnpm test:e2e` and `pnpm test:e2e:base-ui`, on every PR and on pushes to `main`.

## Docs

- `docs/architecture.md` — system architecture and data flow
- `docs/decisions/` — Architecture Decision Records (ADRs)
- `docs/runbooks/` — operational procedures
- `CONTRIBUTING.md` — full contribution guidelines

## Agent skills

### Issue tracker

Tickets are local markdown files under `.scratch/<feature>/`. See `docs/agents/issue-tracker.md`.

### Triage labels

The five default triage roles, kept as a `Status:` line in each ticket. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` at the repo root, and decisions in `docs/decisions/`. See `docs/agents/domain.md`.

### Coordinator loop

Tickets run through the domino-agents loop. Its project config is `docs/agents/domino-agents.md`.
