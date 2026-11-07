# Qube — AI context

## Working agreement

Read TODO.md first and follow relevant specifications in ~/Files/workspace/specs.
Keep durable project context, decisions, research, and validation evidence in this file.
TODO.md contains only unchecked list items for unfinished work; remove completed items.
Work in small reviewable checkpoints: plan, implement one coherent step, report validation,
and leave the next step visible. Do not commit automatically. Keep README minimal and
provide review/preview instructions in chat. Add focused behavioral tests for meaningful
normalization, merge, retention, and query behavior.

Match the user's TypeScript, Svelte, and SvelteKit style in
../wyndis/archive-repo. The shared typescript.md and frontend.md record the conventions:
four-space indentation, double quotes, semicolons, named functions, focused domain
modules, named Props interfaces, Svelte 5 runes, and callback props. Align touched code
with these conventions. Qube remains a WXT extension, not a SvelteKit application.

## Current state and validation

- Reference-code investigation, the extension shell, and the single-page history experiment are implemented.
- Stack: Svelte 5, TypeScript, Tailwind CSS, WXT, npm lockfile, and mise-pinned Node 24.22.1.
- The toolbar action opens a full-tab dashboard with small layout/header/queue/empty-state components.
- The user confirmed the scaffold in Brave Browser Beta on 2026-10-24.
- The history experiment fetches one page from the dashboard with credentials included and only https://api.bilibili.com/* host access. It does not read cookies through the cookies API or persist credentials/results.
- It displays normalized video records, reported part progress, errors, and invalid/unsupported counts. Publication dates remain unknown; it does not infer whole-video watched state.
- The user reported the history experiment worked in Brave Beta on 2026-11-07. Individual progress edge cases were not separately confirmed.
- Last implementation validation: mise run check (zero errors/warnings), mise run test (four focused tests), mise run build, and generated manifest checks passed. Fixtures do not constitute live API validation.
- There is no database or functional default queue yet. The next implementation checkpoint is the metadata experiment.

For local checks use mise run check, mise run test, and mise run build. Load
.output/chrome-mv3 as an unpacked extension in Brave Beta. After rebuilding, reload
Qube at brave://extensions and refresh the dashboard tab.

## User intent

Qube supports the user's preferred video-watching workflow. Priorities have user-defined
meanings such as all watched, watch new releases, catch up next, check new releases,
and just subscribed. Labels can include coding, gaming, or travel. Watch progress is
independent of watched status; only positive full-completion evidence automatically
marks watched, and the user can set watched manually. Ignored means the user does not
intend to watch the video.

The initial requirement is one-way history import so previously watched videos are
recognizable. Inspiration includes Bilibili无限历史记录 and https://pockettube.io/.
Potential future content includes channels, playlists, shorts, livestreams, and other
platform-specific formats, only after their semantics are investigated.

## Product and design

Qube = queue + YouTube. A personal video queue across platforms.

### Agreed scope

- Start with Bilibili; investigate YouTube and Nebula separately later.
- A browser extension with a mostly single-page Svelte dashboard.
- Import progress from platform history; do not observe playback.
- Store minimal normalized records in IndexedDB, retaining them beyond platform history windows.
- Priorities and labels belong to subscriptions. Watched and ignored belong to videos.
- Videos can belong to multiple subscriptions, represented by a mapping table.
- Smart playlists sort newest publication first, never by last viewing or import time.
- Open videos on their platform. No embedded player.
- Automatic backup and two-way platform synchronization are later work.

### Proposed implementation

Svelte + TypeScript + Tailwind CSS + WXT, targeting Chromium; the user tests in Brave Browser Beta.
Use mise for environment and toolchain management, with project tool versions in mise.toml.
A full-tab dashboard reads local data. A background integration imports platform data
and writes it to IndexedDB. No server is needed for the initial app.

Keep three boundaries: platform requests/normalization, storage/merge rules, dashboard queries.
Build only the Bilibili adapter initially; establish a shared contract without a plugin framework.
The adapter needs subscriptions, video discovery/metadata, and history/progress capabilities.
History alone cannot discover unwatched releases.

### Data model

| Store | Fields |
| --- | --- |
| subscriptions | platform, identifier, name, priority, labels |
| videos | platform, identifier, title, publishedAt, progress, watched, ignored |
| videoSubscriptions | videoId, subscriptionId |

Identifiers are strings, scoped by platform. Mapping references use those scoped IDs;
the pair is unique. A video has one shared state regardless of how many subscriptions match.
Do not merge cross-platform uploads by title. Account support starts with one account per
platform; detect account changes before mixing personal state.

Proposed field conventions, to validate during the integration experiment:

- publishedAt: UTC epoch milliseconds, nullable only when metadata is unavailable.
  Unknown dates sort last and display as unknown; never substitute viewing time.
- progress: fraction from 0 to 1, or null if unknown. Convert platform-specific units
  in the adapter. A completion sentinel can establish 1 without a duration.
- watched and ignored: independent booleans, initially false.
- priority: positive integer or null (unassigned); unassigned fails priority filters.
- labels: unique user-provided strings. Priority names remain user-defined.

Keep sync cursors, account identity and operational status outside the domain records.
Do not persist full API payloads or credentials as video data. Additional merge metadata
is justified only if needed to preserve manual decisions or reject stale updates.

### Query behavior

Default: any linked subscription has priority <= 2 AND NOT watched AND NOT ignored.
Return each video once. Sort publishedAt descending, unknown dates last, then scoped ID
for a deterministic tie-breaker. Evaluate conditions about a subscription against the
same linked subscription, rather than combining unrelated creators' attributes.

Start with this default filter. Add saved multidimensional filters after the end-to-end
import works; use structured conditions rather than evaluating arbitrary JavaScript.

### Import and retention rules

- Upsert by stable identity; repeated imports must not create duplicates.
- Missing or expired remote history never deletes local records or resets watch state.
- Metadata updates preserve priorities, labels and ignored state.
- A partial history response must not erase previously discovered creator mappings.
- Completion sets watched automatically only on positive completion evidence.
  Do not round partial progress to completion.
- Manual watched decisions must survive reimport. The minimal schema does not distinguish
  manual false from default false: resolve override representation before implementing merges.
- Progress is the latest reported position, not necessarily a lifetime maximum; rewatching
  must not automatically clear an established watched flag.
- Commit each imported page atomically before advancing its cursor. Show partial failures.
- Multipart completion semantics must be established before treating one part as the
  whole video. Initially validate ordinary single-part videos.

### First dashboard

Keep Svelte files small: compose the page from focused components and layouts.
Use Tailwind utilities with shared theme tokens. Keep review instructions in chat.

One page with subscription priorities/labels, the default newest-first queue, watched
and ignored actions, platform links, and sync status/action. Show incomplete metadata
honestly. Styling and additional filter controls follow a working import path.

### Deferred

Automatic backup, other platforms, richer subscription types, two-way sync, embedded
playback, and support for special formats beyond validated Bilibili videos.
Manual export/import can precede automatic backup once persistence works.

## Bilibili integration evidence

Source inspection completed 2026-10-24 against mundane799699/bilibili-history-wxt,
commit aaacfea22ab27fc2970061625377cf317b70662b. This is an implementation precedent,
not a documented platform API guarantee. The user's later successful Qube experiment
confirms only the basic signed-in request path.

### Observed in the reference source


- The background importer requests `/x/web-interface/history/cursor` with `max`,
  `view_at`, `type=all`, and `ps=30`. It obtains the Bilibili session cookie and uses
  it in requests. Qube must validate its own browser authentication/request mechanism.
- Pagination follows returned `cursor.max` and `cursor.view_at`. The reference checks
  `cursor.is_end` and empty lists; a reset cursor can otherwise loop to the first page.
- The importer maps video IDs, title, author ID/name, progress, duration and viewing
  time. Its saved history snapshot does not include publication time or a creator array.
- The history UI interprets progress `-1` as completed; otherwise it displays a ratio
  of progress to duration. Missing duration/progress does not establish completion.
- Different history business types coexist. Start with ordinary video records;
  explicitly handle unsupported records without pretending they are ordinary videos.
- The reference requests broad permissions. Derive Qube's minimum permissions from
  its own experiment rather than copying the reference manifest wholesale.

### Consequences for Qube

Keep the history adapter small and read-only. Normalize completion sentinels and units
at the boundary; do not expose Bilibili-specific values in the shared interface.
Fetch publication dates and collaboration metadata through a separately validated path.
Never use view_at as publishedAt. A single author in history does not establish the
complete video-subscription mapping. Existing records must survive remote history expiry.

### Source links


- [History importer](https://github.com/mundane799699/bilibili-history-wxt/blob/aaacfea22ab27fc2970061625377cf317b70662b/entrypoints/background.ts#L1125)
- [History response model](https://github.com/mundane799699/bilibili-history-wxt/blob/aaacfea22ab27fc2970061625377cf317b70662b/utils/types/index.ts#L1)
- [Progress display](https://github.com/mundane799699/bilibili-history-wxt/blob/aaacfea22ab27fc2970061625377cf317b70662b/components/HistoryItem.tsx#L107)
- [Extension permissions](https://github.com/mundane799699/bilibili-history-wxt/blob/aaacfea22ab27fc2970061625377cf317b70662b/wxt.config.ts)
