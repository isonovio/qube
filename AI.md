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
The item/feed refactor and IndexedDB persistence are implemented. Loading video details
saves metadata and initialized/reconciled status locally; the saved-items experiment
restores them on dashboard startup and supports watched/ignored edits. There is no
functional default queue or automatic history ingestion yet. Browser persistence was confirmed by the user on 2026-11-12. Next is paginated history persistence. Completed/replayed live evidence
still needs validation before importing automatic completion.

Stack: Svelte 5, TypeScript, Tailwind, WXT, npm lockfile, mise-pinned Node 24.22.1.
Use mise run check, mise run test, and mise run build. Load .output/chrome-mv3 as an
unpacked extension in Brave Beta. After rebuilding, reload at brave://extensions and
refresh the dashboard. Last checks: zero type errors/warnings, 37 tests, production build.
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
- ItemStatus is the single stored item status: itemId, ignored, watched. There is no
  separate ItemUserState or computed whole-item status projection.
- FeedUserState owns feedId, followed, priority, and categories. Priority is positive
  or null; categories are unique strings. New feed state is unfollowed/unassigned.
- BilibiliVideoStatus extends ItemStatus with its tag, per-CID PartProgress records,
  and knownPartIds. PartProgress retains latestPlayback and cumulative completedAt.
  There are no per-part manual watched overrides. Missing progress means unknown.
- Mark watched/unwatched directly sets status.watched to true/false. No translation
  into per-part decisions or fabricated completion evidence is needed.
- Imported completion may set watched=true again after a manual unwatched action.
  This deliberately supersedes the earlier persistent manual-unwatched override policy.

Fetched metadata and user state are separate serializable records. Metadata reconciliation
has no user-state argument, so it cannot overwrite priorities, categories, ignored flags,
manual decisions, or playback evidence. Both tagged item data and tagged status
extensions are persisted losslessly in separate object stores. Raw API transport
DTOs remain private to integration normalization/conversion and are not storage records.
No credentials or full raw API payloads are retained.

## Behavior and presentation

src/models/integration.ts defines exactly two integration operations:
reconcileMetadata(previous, snapshot) and reconcileStatus(previous, incoming, item).
The second receives current metadata because Bilibili needs the active part inventory
to interpret completion and discover additions. Both return new records without mutating
the inputs. The Bilibili implementations live in models/video-refresh.ts and
models/video-status.ts and are registered by integrations/bilibili/index.ts.

Core queries read status.watched directly. The item UI can display part completion
counts as additional information, but those counts do not replace the stored boolean.

src/app is the composition boundary. It declares the known tagged types (currently only
Bilibili), registers behavior and Svelte views by tag, and dispatches through ItemView
and FeedView. Adding a flavor extends these unions/maps. No plugin discovery or dynamic
loading framework is needed. Core contracts and future query/storage code must not
import Bilibili types; app composition may import integrations. Integrations depend on
shared core contracts, never on app composition.

The existing experiment passes a rendering snippet from dashboard composition through
to the detail preview. It now exercises ItemView/FeedView and Bilibili-owned components.
History diagnostics stay separate from the reusable item/feed presentation. Loading
metadata does not yet import the history row into BilibiliVideoStatus.

## Bilibili reconciliation and watch semantics

A BilibiliVideo owns metadata, creator feeds, part metadata/lifecycle, partsComplete,
firstSeenAt, and metadataFetchedAt. Its parts are not separate core items. Part identity
is CID within a BVID; position/page is mutable ordering information. Part metadata holds
title, duration, active, firstSeenAt, lastSeenAt, and contentChangedAt. Separate status
holds watched, ignored, and integration-specific progress evidence.

Metadata reconciliation:
- Validate explicit partsComplete/creatorsComplete flags. Partial responses may
  add/update but cannot retire missing parts or remove creators.
- Same CID retains identity across title/order/duration updates. New CID creates an
  active part. Missing CIDs in a complete snapshot become inactive but remain retained.
  Returning identical CIDs reactivate; replacement CIDs at the same position are new parts.
- Changed known duration flags contentChangedAt. Unknown duration/date/thumbnail does
  not erase known values. Repeated identical snapshots do not move the edit marker;
  learning a previously unknown duration is not an edit signal.
- Duration is only a possible edit signal, not proof of actual content change. The
  observation time is not the actual edit time.
- Capture fetchedAt at request start. Ignore equal/older snapshots. Reject malformed,
  private/unavailable, and empty purportedly complete responses without retiring data.

Status reconciliation:
- Previous ignored is always preserved. Incoming watched/ignored booleans do not
  overwrite local flags; Bilibili promotes watched from validated completion evidence.
- Merge playback by newest viewedAt; retain cumulative completedAt through partial
  rewatches and stale imports. Completion can come from a validated completion sentinel
  or exact position==duration with a positive duration matching known part metadata.
  Never round partial progress to completion. Incoming completedAt is already-normalized
  cumulative evidence, not an unvalidated raw API field.
- A completion import sets watched=true only with a complete, nonempty active part
  inventory and valid completion evidence for every active part. One completed part
  cannot establish whole-video completion. Pre-edit evidence cannot promote a changed
  part to complete. History attribution still requires validated CID/video identity;
  number-only matching remains diagnostic.
- Partial progress does not reset watched. A metadata-only refresh with no new parts
  also preserves it, including a manual false decision. Reimporting completion can
  overwrite that manual false; there is no provenance/override distinction.
- knownPartIds records all metadata CIDs already reconciled into status. An unseen
  active CID reopens a watched item; a reorder or returning known CID does not. Record
  additions once, so a subsequent manual watched=true remains true on unchanged metadata.
  Incoming knownPartIds is not trusted to mark newly discovered parts as already known.
- A duration edit does not by itself clear an existing watched boolean. With the
  simplified model there is no distinction between a manual and an automatic true.
  The edit marker still blocks stale evidence from promoting an unwatched item.
- Run reconcileStatus after metadata refresh, supplying an empty evidence status when
  there is no history import. Initialize status as watched=false, ignored=false, empty
  progress/known IDs, then reconcile the initial inventory before user actions.
- Mark watched/unwatched is a direct boolean edit. It leaves progress unchanged.
  Ignoring an item continues to cover future parts. Pending live completion/replay
  validation remains in TODO.md before wiring automatic history ingestion.

Core queries use status.watched plus status.ignored and linked feed
preferences. Default queue: a linked followed feed has priority <= 2, item is not watched,
and not ignored. Evaluate all feed predicates against the same feed; return each item
once. Sort publication time descending, unknown last, then ID for deterministic ties.
Times are UTC epoch milliseconds. Never substitute viewing/discovery time for publication.
An old video with a newly discovered part may reappear low in the queue; retain discovery
time for a possible later view without pretending it is publication time.

## Persistence and remaining implementation

Database qube, version 2, uses idb for promise-based IndexedDB access. Storage access contracts live in src/storage/access.ts. Application operations in
src/app/item-operations.ts and feed-operations.ts compose those accesses, including
registered integration reconciliation, feed freshness, and preference rules.
src/app/storage.ts connects the app to IndexedDB. Backend schema, creation, accesses,
and transaction handling are separate modules under src/storage/indexeddb. Core storage imports no Bilibili types and stores full structured-cloned
records, retaining integration fields.

- items: key id, full tagged record; publishedAt index on metadata.publishedAt. Unknown
  dates have no index entry but are retained and included in the saved-items list.
- feeds: key id, envelope { id, data, fetchedAt }; full tagged feed under data. Timestamp
  prevents an older snapshot from another item overwriting newer shared feed metadata.
- itemFeeds: unique compound key [itemId, feedId], indexed by both itemId and feedId.
- itemStatuses: key itemId, full tagged status including watched/ignored and per-part evidence.
- feedUserStates: key feedId, followed/priority/categories and retained extension fields.

saveItem uses storage.write with transaction-scoped accesses across all six stores, reads current metadata
and status, synchronously reconciles, and replaces that item's links from the reconciled
result. Partial snapshots therefore preserve known links. Feed preferences are created
unfollowed/unassigned only when absent. Removed relationships never delete feed records
or preferences. Status and preference edits use their own read-modify-write transactions
and retain extension fields. Failures abort the entire transaction; network requests
finish before transactions begin. Storage read/write promises resolve only after commit;
access callbacks must not wait for network or timers. Connections close on version changes.

The application names its typed item/status pair AppItemRecord.
The app reads item/status pairs consistently, rejects unsupported tags or mismatched
identities without changing their data, and displays known publication dates newest
first, unknown last, with ID tie-breaking. Loading details uses a composition-supplied
save callback, so integrations do not depend on app/storage implementation. SavedItems
is a core persistence experiment under src/experiments/components, not the default queue.
It offers refresh and direct watched/ignored controls. Other tabs can use refresh to
see updates; automatic cross-tab UI synchronization is not implemented.

Tests use fake-indexeddb in Node and verify close/reopen round trips, all-store rollback,
concurrent flag edits, partial/stale metadata, new-part reopening, unique relationships,
shared feed freshness, and retained status/preference extensions. The user confirmed the Brave Beta persistence checklist passed on 2026-11-12: saved details and watched/ignored flags survive reload, reopen, and metadata refresh without duplication. The history preview is still
in-memory: no personal history evidence or credentials are persisted in this checkpoint.
Account-change detection is required before future personal-history import.

Future work remains in TODO.md: history persistence, followed feeds/preferences,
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
request helper. Initially nothing was persisted; the 2026-11-09 checkpoint now saves
metadata/status when details are loaded, while history stays in memory. The preview converts pubdate to epoch milliseconds,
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


## History pagination checkpoint (2026-11-12)

The read-only history experiment now accepts server cursors and offers Load older history.
Cursor max/view_at/business follow the previously inspected importer. Raw page length,
not the number of supported videos, determines an empty page. Missing/malformed cursors
stop pagination with an explanation. Repeated cursors stop traversal; failed requests
preserve the current page and cursor for retry. Reload recent history resets traversal
only after a successful request. History remains in memory, with no automatic completion
or account-bound imports yet. Live completed/replayed evidence and account-change handling
remain prerequisites for persistent history ingestion.


## Account-aware history preview

The user confirmed manual pagination behavior. The preview now obtains the signed-in
account from /x/web-interface/nav before and after each history page. It retains only
mid (as an ID string) and optional uname, not other account fields or credentials.
Older-page requests require the existing preview account ID. A mismatch before the
request prevents fetching history; a mismatch or failed identity check afterward rejects
the fetched page. Existing preview data, pagination state, and account label survive
errors. Load recent history starts a new preview for the currently verified account.

These checks detect observed account changes, but the separate API requests are not an
atomic server snapshot: an account switch and switch back between checks cannot be
excluded. Personal history is still not persisted. Persistent imports must additionally
bind their stored checkpoint to an account and check ownership inside the write
transaction; this preview guard alone is not sufficient for database account isolation.

Endpoint fields were checked against a working client implementation:
https://github.com/Zero-wyc/ZViewerCLI/blob/main/bilibili.go
Tests cover strict identity normalization, same-ID name changes, mismatched accounts,
logout during a request, failed verification, cursor retry, and fresh-preview reset.
Live Brave verification of this account-aware checkpoint remains pending.


## Known accounts

Accounts are an approved set keyed by (integration, accountId), with no one-account-per-
platform restriction. All known accounts contribute to the same library. The integration
namespaces identity; it is not an approval slot. KnownAccount stores identity, optional
display name, and approvedAt. No credentials or unrelated account fields are retained.
Version 2 adds the knownAccounts store without modifying version-1 records or indexes.
Repeated confirmation preserves the original approval time.

An unknown Bilibili account is shown by name and ID, with Add known account and continue
and Not now actions. Unknown accounts do not fetch history pages. Confirmation stores
only the exact displayed identity, then starts a fresh, account-checked history request.
If the session switched meanwhile, the new identity requires its own confirmation.
Known accounts survive reload and do not prompt again. Public video metadata refreshes
and local watched/ignored actions remain independent of account approval.

Application account operations include writeAccountUpdates: it checks known status in
the same write transaction as account-derived record updates and rolls back on failure.
History persistence is not implemented yet; its future page/cursor write must use this
guard. Each import cursor must be keyed by account identity, and feed membership must
retain its contributing account so one account's unfollow cannot erase another's.
The preview's before/after identity checks still have the non-atomic limitation above.
No account-removal UI is implemented in this checkpoint.

Validation: 52 tests pass; type checking and production build pass. Tests include v1-to-v2
migration, retained indexes/data, independent same-platform accounts and equal IDs on
different integrations, reopen persistence, unknown-account refusal, atomic rollback,
and switching accounts between confirmation and the fresh request. Live confirmation
and reload behavior remains to be verified in Brave Beta.
