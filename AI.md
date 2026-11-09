# Qube — AI context

## Working agreement

Read TODO.md first and follow relevant specifications in ~/Files/workspace/specs.
Keep project decisions, research, and validation here. TODO.md is only a flat unchecked
list of unfinished work; remove completed checkpoints. Plan and implement one coherent,
reviewable checkpoint per turn, report validation, and do not commit automatically.
Keep README minimal and give review/preview instructions in chat.

Match the user's TypeScript/Svelte style in ../wyndis/archive-repo and shared
specs/typescript.md and frontend.md: four-space indentation, double quotes, semicolons,
named functions, focused modules, named Props interfaces, Svelte 5 runes, callback props.

## Current state

The WXT/Svelte extension shell and read-only Bilibili history/metadata experiments work.
The user confirmed the shell in Brave Browser Beta on 2026-10-24 and supplied live
single-part collaboration and multipart examples on 2026-11-07 (evidence below).
The item/feed refactor is implemented. There is no database, functional default queue,
or automatic history ingestion yet. Next is persistence of tagged records and separate
user state, preserving integration-specific fields. Completed/replayed live evidence
still needs validation before importing automatic completion.

Stack: Svelte 5, TypeScript, Tailwind, WXT, npm lockfile, mise-pinned Node 24.22.1.
Use mise run check, mise run test, and mise run build. Load .output/chrome-mv3 as an
unpacked extension in Brave Beta. After rebuilding, reload at brave://extensions and
refresh the dashboard. Last checks: zero type errors/warnings, 22 tests, production build.
Fixture tests are not live validation. The new component dispatch is build-checked;
its appearance should be reviewed in Brave Beta.

## Product intent

Qube = queue + YouTube, a personal queue across platforms, starting with Bilibili.
YouTube/Nebula, richer feeds, and other content formats follow later investigation.
Import platform history instead of observing playback. Open content on its platform;
there is no embedded player or initial server. Retain records beyond remote history
windows. Inspiration: Bilibili无限历史记录 and https://pockettube.io/.

Feed priorities have user-defined meanings such as all watched, watch new releases,
catch up next, check new releases, and just subscribed. Categories include coding,
gaming, and travel. Ignored means the user does not intend to watch an item.
Smart playlists use structured filters, never arbitrary JavaScript evaluation.

## Model and ownership — item/feed design

This supersedes the earlier platform-specific core video/part/store proposals.

- Item and Feed base interfaces contain only id.
- ItemMetadata: URL, title, thumbnail URL, nullable publication time.
- FeedMetadata: URL, name, thumbnail URL.
- Integrations own tagged concrete records: BilibiliVideo extends Item with type
  bilibili_video; BilibiliUp extends Feed with type bilibili_up. Useful flavor-specific
  fields are retained in the typed record, not stripped down to common metadata.
- IDs are globally scoped by integration and flavor; Bilibili uses bilibili:video:<BVID>
  and bilibili:up:<MID> with encoded identifiers. Never merge by title.
- ItemFeed links itemId/feedId. One collaboration item can map to several feeds and
  still has one user state. Discovering a feed does not mean following it.
- ItemUserState owns itemId and ignored. FeedUserState owns feedId, followed, priority,
  and categories. priority is positive or null; unassigned fails priority filters;
  categories are unique user strings. New feed state is unfollowed/unassigned.
- BilibiliVideoState extends ItemUserState with its tag and per-CID PartUserState records.
  Each part state holds manualWatched (true/false/null), latestPlayback, and completedAt.
  A missing part state means no viewing evidence or manual decision yet.
- ItemStatus exposes the common watched boolean. The integration computes it; the core
  does not interpret parts, progress, or completion sentinels. Do not persist a duplicate
  whole-item watched flag that can become stale after metadata refresh.

Fetched metadata and user state are separate serializable records. Metadata reconciliation
has no user-state argument, so it cannot overwrite priorities, categories, ignored flags,
manual decisions, or playback evidence. Both tagged item data and tagged user-state
extensions must be persisted losslessly when storage is implemented. Raw API transport
DTOs remain private to integration normalization/conversion and are not storage records.
No credentials or full raw API payloads are retained.

## Behavior and presentation

src/models/integration.ts defines the typed reconcile/createState/summarize/markWatched
contract. The Bilibili implementation lives in integrations/bilibili/index.ts.
Integration-specific fields are useful both to UI and to behavior: new parts can change
watched status. The core consumes the resulting common status rather than reimplementing
platform rules.

src/app is the composition boundary. It declares the known tagged types (currently only
Bilibili), registers behavior and Svelte views by tag, and dispatches through ItemView
and FeedView. Adding a flavor extends these unions/maps. No plugin discovery or dynamic
loading framework is needed. Core contracts and future query/storage code must not
import Bilibili types; app composition may import integrations. Integrations depend on
shared core contracts, never on app composition.

The existing experiment passes a rendering snippet from dashboard composition through
to the detail preview. It now exercises ItemView/FeedView and Bilibili-owned components.
History diagnostics stay separate from the reusable item/feed presentation. Loading
metadata does not yet import the history row into BilibiliVideoState.

## Bilibili reconciliation and watch semantics

A BilibiliVideo owns metadata, creator feeds, part metadata/lifecycle, partsComplete,
firstSeenAt, and metadataFetchedAt. Its parts are not separate core items. Part identity
is CID within a BVID; position/page is mutable ordering information. Part metadata holds
title, duration, active, firstSeenAt, lastSeenAt, and contentChangedAt. Viewing evidence
and manual decisions live only in the separate BilibiliVideoState.

- Reconcile validated snapshots with explicit partsComplete/creatorsComplete flags.
  Partial responses may add/update but cannot retire missing parts or remove creators.
- Same CID: preserve identity and update title/order/known duration. New CID: add an
  active part with no viewing state; a previously watched item becomes eligible again.
- A missing CID in a complete snapshot becomes inactive but is retained. Its user state
  remains intact. Returning identical CIDs reactivate; different CIDs at the same position
  never inherit watch state.
- A changed known duration flags contentChangedAt. Retain old playback evidence, but
  completion predating that observation no longer automatically marks the part watched.
  Manual true/false wins; fresh validated completion can establish watched again.
  Repeated unchanged snapshots do not move the marker. Learning an unknown duration
  does not imply an edit. Unknown duration/date/thumbnail does not erase a known value.
- A duration change is only a possible edit signal, and local observation is not the
  actual edit time. Unchanged metadata cannot prove unchanged content.
- Capture fetchedAt at request start. Ignore equal/older snapshots so slower old
  requests cannot roll metadata back. Reject malformed and empty purportedly complete
  snapshots. Failed/private/unavailable responses never retire data.
- An item is watched only with a complete part inventory, at least one active part,
  and every active part watched. Show counts, not an average of part percentages.
- Mark watched/unwatched applies to current active CIDs only. It preserves inactive
  states, playback evidence, and ignored. New parts receive no inherited override.
  Ignored applies to the item including future parts.
- Latest playback can decrease on rewatch without erasing completedAt. Manual false
  is distinct from no override. Clearing an override restores evidence-based behavior.
- History assignment must use validated CID/video identity and duration/completion
  semantics; a number-only match is diagnostic. Do not round partial viewing to complete.

Core queries use integration.summarize(item, state).watched plus ignored and linked feed
preferences. Default queue: a linked followed feed has priority <= 2, item is not watched,
and not ignored. Evaluate all feed predicates against the same feed; return each item
once. Sort publication time descending, unknown last, then ID for deterministic ties.
Times are UTC epoch milliseconds. Never substitute viewing/discovery time for publication.
An old video with a newly discovered part may reappear low in the queue; retain discovery
time for a possible later view without pretending it is publication time.

## Persistence and remaining implementation

Plan storage around items, feeds, itemFeeds, itemUserStates, and feedUserStates. Persist
whole typed payloads, including integration-owned fields. The physical IndexedDB schema
and indexes will be implemented next, replacing the old creators/videos/parts-centric
schema plan. Any watched-status cache must be recomputed transactionally after metadata
or user-state changes, not treated as a second source of truth.

Apply reconciled metadata, feeds, and relationships atomically against current stored
records. User-state edits must be isolated from metadata updates. Store account identity,
sync cursors, and operational status separately; detect account changes before mixing
personal state. Repeated imports deduplicate by stable identity. History expiry never
deletes local records. Commit history pages before advancing cursors and show failures.
Future work remains in TODO.md: storage, history persistence, followed feeds/preferences,
release discovery, queue, smart playlists, scheduled refresh, backup. Two-way sync and
other platforms remain later work.

## Source layout

src/models contains flavor-independent contracts; src/app contains composition/registries
and dispatch views; src/components contains production shell UI. Each sibling
integrations/<platform>/ owns api/, models/, components/, experiments/, and its entry point.
Tests mirror both source roots: tests/src/... and tests/integrations/..., with .test.ts.
The old all-TypeScript-under-src convention is superseded by these two source roots.
WXT uses srcDir: src and root wxt.config.mjs. Tailwind explicitly scans integrations/.
Generated .wxt files are tool-owned. Test discovery remains tests/**/*.test.ts.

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

## Metadata experiment — 2026-11-07

Each history card has a manual video-details request to
/x/web-interface/view?bvid=… using the existing API host permission and credentialed
request helper. Nothing is persisted. The preview converts pubdate to epoch milliseconds,
combines owner and staff by creator ID, and lists pages by part number with their CID
and duration. Unknown publication time stays unknown; ctime and viewing time are never
substituted. Inconsistent part counts, duplicated part IDs, invalid creators, mismatched
video identity, and missing staff on explicitly collaborative responses produce errors.
The UI labels creators as reported by Bilibili; their completeness requires live comparison.

The history-to-metadata comparison uses history CID when available and checks for
conflicting part numbers. Without CID, the preview labels the match as number-only.
Metadata does not establish per-part watch history or whole-video completion, and no
watched flag is set. A user screenshot confirms a successful metadata response for a single-part collaboration;
comparison with the platform and multipart examples still need verification. Tests cover normalization, creator deduplication,
inconsistent responses, and credentialed requests; they do not prove live behavior.

Implementation precedent for pubdate and separate page/CID identities:
https://github.com/yt-dlp/yt-dlp/blob/master/yt_dlp/extractor/bilibili.py
This source is not a platform API guarantee. The experimental owner/staff and pages
response contract must be checked against the user's live examples.

### User-provided live example — 2026-11-07

Screenshot of Qube shows BV1CxxX6xEfb with metadata successfully loaded:
- Two reported creator IDs: 3168104 and 34653604.
- Published display: 11/4/2026, 1:21:26 AM; last viewed: 11/7/2026, 7:02:55 PM.
- One part, page 1, CID 43314120720, duration 10405 seconds.
- History reports part 1 and 92% progress; the part-number match is displayed.

This confirms the live metadata request and rendering of multiple creators, publication
time, and a single part. The screenshot alone does not independently verify timestamp
accuracy, creator-list completeness, the progress denominator, or multipart completion.

### Multipart diagnostics

History normalization now retains contentId, positionSeconds, durationSeconds, and
completionReported separately from the computed fraction. The completion sentinel
becomes completionReported rather than a negative playback position. Invalid or absent
values stay unknown; zero duration is preserved but cannot produce a percentage.

The preview shows this evidence and compares history duration with the matched part.
A present but unmatched CID never falls back to a part-number match. CID/part-number
conflicts are explicit. Percentages are labeled History progress until their denominator
is verified; no multipart watched state is inferred. Eleven tests, type checking, and
the production build passed. The user subsequently supplied the live multipart example below.

### User-provided multipart example — 2026-11-07

The screenshot shows three parts, with history reporting part 2:
- Part 1: CID 36916560558, duration 4468 seconds.
- Part 2: CID 36916627360, duration 1295 seconds.
- Part 3: CID 36916628941, duration 1326 seconds.
- History CID: 36916627360; playback position: 1288 seconds; duration: 1295 seconds.
- The preview correctly identifies the CID and duration match for part 2 and shows 99%.

This is live evidence that the progress denominator describes the reported part for
this video, not the sum of all three durations. The position is seven seconds short
of the part's duration, so it does not establish completion. It provides no watch state
for parts 1 or 3. Completed-part sentinel behavior and replay behavior remain unverified.
Any storage design must preserve part identity and avoid treating one part's completion
as whole-video completion.
