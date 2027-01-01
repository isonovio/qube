# Qube — AI context

This file is for resuming work: how to work here, where things are, and the design choices and lessons that the code does not show on its own. It describes the current state. When code changes, rewrite the affected section in place instead of appending dated notes; git holds the history. Unfinished work lives in TODO.md.

## Purpose

Qube (queue + YouTube) is a personal, local-first video queue in a browser extension. It imports what the signed-in user has watched, whom they follow and what those creators have published, keeps that in a local library that outlives the platform's own history window, and presents a triage queue.

- Bilibili is the only integration. YouTube, Nebula and richer feed types are backlog, so the core stays integration-neutral.
- Qube reads platform state through the user's browser session: the only host permission is `https://api.bilibili.com/*`, and requests include the browser's cookies. It never writes back to the platform, embeds a player, runs a server, or stores credentials or raw API rows. Videos open on their platform.
- Everything (sync, storage, backup) runs in the dashboard page while it is open. The background service worker only opens the dashboard when the toolbar action is clicked. Entry: `src/entrypoints/dashboard/App.svelte` calls `createApp()`.

## Working agreement

- Read TODO.md first.
- Plan first, then implement one small, reviewable checkpoint at a time. Edit only; never stage or commit. The user reviews and commits, and commits mark audited code.
- Report validation for each checkpoint: `mise run verify`, and `mise run build` when bundling could be affected.
- Tests are not browser verification. The user verifies behavior in Brave Beta; put pending verification items in TODO.md and remove them once confirmed.
- A change to a persisted shape (IndexedDB records, snapshot format, backup state) is its own checkpoint, separate from refactors, with the migration approach agreed first.
- Keep README minimal; give review and preview instructions in chat.

## Commands and setup

WXT 0.21 (Manifest V3), Svelte 5 runes, Tailwind 4, strict TypeScript with `noUncheckedIndexedAccess` and `verbatimModuleSyntax`. Libraries: `zod/mini`, `idb`, `@noble/hashes`, `@tanstack/virtual-core`. Node 24.22.1 is pinned by mise; npm lockfile.

| Task       | Command                                                                         |
| ---------- | ------------------------------------------------------------------------------- |
| Everything | `mise run verify` (check, lint, test, format:check, in that order)              |
| Type check | `mise run check` (wxt prepare, then svelte-check)                               |
| Lint       | `mise run lint` (ESLint, then dependency-cruiser over `src` and `integrations`) |
| Tests      | `mise run test` (Node test runner with type stripping and the Svelte preload)   |
| Format     | `mise run format` / `mise run format:check` (Prettier, Markdown included)       |
| Build      | `mise run build`, output in `.output/chrome-mv3`                                |

- Load `.output/chrome-mv3` as an unpacked extension in Brave Beta. After rebuilding, reload it at brave://extensions and refresh the dashboard.
- Folder backups need the File System Access API, which is behind a Brave flag; see README.md.

## Conventions

- Formatting: four spaces, double quotes, semicolons, trailing commas, print width 180.
- Comments: none by default, in refactors too. Write one only where the reason cannot be seen from the code (a cast, an error-handling order, a transaction constraint), in one line.
- Imports: relative (`./x.ts`) inside one directory; anything else through the `#src/*`, `#integrations/*` and `#tests/*` aliases from `package.json` `imports`. Every local import names its extension. Lint forbids `../` and sorts imports with `simple-import-sort`; `npx eslint --fix .` applies the order.
- ESLint uses typescript-eslint's recommended type-checked set plus `switch-exhaustiveness-check`, so a `switch` over a tagged union must cover every case. Type information is off for `.svelte` components, where ESLint sees other components as `any`; svelte-check covers them. Deliberate exceptions: `unbound-method` (factories hand methods around as values), `require-await` (async functions implement promise-returning interfaces), and in tests `no-base-to-string` and `only-throw-error`.
- Names: a View is an integration-neutral projection of a record, a ViewModel describes rendering, a Controller owns interaction state and lifecycle, a Service is a shared capability, a Control owns user actions. `key` always means a branded composite key (`ItemKey`, `FeedKey`, `AccountKey`, minted only by `itemKey`, `feedKey`, `accountKey`); `id` is a platform ID, a category ID or a render ID.
- Factories are closures named `createX`, laid out as state, helpers, then the returned object, with an explicit interface declared in the same module. Stateful modules use `$state` and the `.svelte.ts` suffix. No module holds mutable state at top level; `createApp` creates shared state and passes it down. Only `src/data/models` and `src/app/contracts` hold central types.
- Dependencies are passed as the typed objects that own them, not as bags of callbacks. A consumer that needs part of one writes `Pick` at its own signature; a cut that recurs gets a name declared with the provider, and the provider is composed from it (`Storage` extends `SnapshotReader` and `LibraryReplacer`). Lifecycle that only the composer calls goes on the return type (`StorageConnection & { start; dispose }`).
- State is a tagged union with one owner. New user-started actions use `createOperation()` (`idle`, `running`, `succeeded`, `failed`) instead of a busy flag plus an error string; richer lifecycles define their own union beside the factory.
- Shared constants have one home each: durations in `src/data/duration.ts`, feed priorities beside the feed model, their names in `presentation/filters/choices.ts`, item state wording in `presentation/queue/items/states.ts`, Bilibili's `integrationId` in its `data/models/integration.ts`.

## Layout and dependency rules

```
src/data/models        persisted record shapes and their Zod schemas
src/data/library       in-memory collections, queries, transactional updates, storage contracts
src/data/storage       IndexedDB implementation of those contracts
src/data/snapshot      snapshot format, pure arithmetic, capture and restore preparation
src/data/filesystem    generic file and folder helpers
src/app/contracts      cross-boundary types: control descriptors, views, integration contract
src/app/services       storage connection, reactive library, jobs, backup, export, restore
src/app/queries        pure functions over views: filters, ordering, grouping, counts
src/app/controls       stateful user actions
src/app/presentation   view models for header, sidebar, queue and cards
src/app/composition    createApp, plus the one file that imports concrete integrations
src/ui                 Svelte components that render view models and control descriptors
integrations/bilibili  api/ (transport, endpoints, schemas, adapters), data/, app/
tests/                 mirrors src and integrations, `.test.ts` suffix
```

dependency-cruiser enforces the layering with the rules in `.dependency-cruiser.js`; when a layer or folder is added, add its rule there. The Bilibili layers are a table (`bilibiliLayers`) of what each may import; its empty `data/migrations` row is kept for the next migration. The main lines:

- `data` imports only `data`; `models` only `models`; `library` only `library` and `models`. Snapshot `arithmetic` and `format` are pure, and `filesystem` knows nothing about snapshots or backups.
- `app/services` and `app/controls` never import `presentation` or `composition`; export and restore never import the backup service; `app/queries` is pure.
- Only `src/app/composition/integrations.ts` imports a concrete integration. Core code never imports or interprets integration fields.
- `ui` imports from `app` only with `import type`. That rule is in ESLint, because dependency-cruiser reads compiled Svelte, where type-only imports are gone.
- No runtime import cycles, except `Action.svelte` and `SecondaryActions.svelte`, which render each other.

## Data model

- Every aggregate is `{ identity, metadata, status }` with `identity = { integration, id }`, addressed by the key `JSON.stringify([integration, id])`. Metadata describes the thing; status is the user's relation to it plus the integration's sync cursors. Derived views are never persisted.
- Core records: items (`state` is one of `unwatched`, `watched`, `watch_later`, `ignored`, mutually exclusive), feeds (`followed`, `priority` 1–7 or null, `categoryId`), accounts (presence means approved), and categories (trimmed, case-insensitively unique names; "Unassigned" is reserved). Unwatched means unlabeled, so it excludes Watch Later.
- Schemas are Zod Mini `looseObject`s beside their models, and types are inferred from them. Unknown fields are preserved, which is how integrations keep their own fields on core records. The flip side is in Lessons.
- Core records hold only what core functions and the shared UI use. Whatever only an integration needs, such as cursors, sync revisions and playback evidence, stays in that integration's fields.
- Fetched source data is input to the reconciliation of these records. Do not add a persisted entity for each source.
- `src/data/library/collection-kinds.ts` is the one table of the four collections. Code that does the same to every collection goes through `eachCollection`, `recordsByCollection` or `changesByCollection`. Three places name the collections explicitly on purpose: `ReadAccess` and `WriteAccess` (the typed surface callers use), the database version 13 schema, and the wire formats (`committedUpdateSchema`, the snapshot collection list).

## Storage

- IndexedDB `qube`, version 13. Older versions are rejected without mutation; there is no schema migration code.
- One write path: `LibraryWriter.update(reconcile)` runs in a single transaction over all stores. Finish network requests first; a callback that awaits network or timers lets IndexedDB auto-commit. Revision and cursor assumptions read before a fetch are re-checked inside the transaction.
- A commit publishes one `CommittedUpdate` after it lands; a failed transaction publishes nothing. The storage connection relays commits from other tabs over `BroadcastChannel("qube:commits")` and recovers missed ones with a revision check every 60 s. The library state applies consecutive deltas and reloads a snapshot on any gap.
- Library queries are synchronous reads of memory and never touch storage. Views update from the committed deltas, so mutation controls do not refresh the UI.
- There is deliberately no persistent change journal: a restart or a gap in the deltas leads to a full snapshot.
- Controls that change records take a `LibraryWriter`. Only storage, backup and restore services use `Storage` itself.
- `replace(records)` bumps `revision` and `generation`. Each storage session captures the generation, so after a restore every open session, including the one that restored, can no longer write, and the dashboard reloads.

### Record migrations

The infrastructure is kept on purpose with no migration registered; do not flag it as dead code. A `RecordMigration { integration, version, item, feed, account }` is registered through `IntegrationDefinition.recordMigration`. `openLibrary` runs it in one transaction when the version differs from the marker `integration:<id>:records`, then writes the marker; a failure rolls back and retries on the next open. Once the user has migrated and verified, the converter is deleted.

A new migration must use a higher version than the integration's last one. A reused version matches the marker on the user's database and is silently skipped. Used versions:

| Integration | Version | Purpose                                                |
| ----------- | ------- | ------------------------------------------------------ |
| `bilibili`  | 1       | Record shape conversion; removed in `0a471bc`.         |
| `bilibili`  | 2       | Creators reduced to `{ identity, metadata }`; removed. |

`migrateSnapshot` (`src/data/snapshot/library/migrate.ts`) is deliberately unused. It is wired into restore only while a migration needs it, and that wiring is deleted with the converter. Do not report restore bypassing migrations as a gap.

## App layer

- Header, sidebar and queue header are lists of control descriptors (`contracts/controls.ts`) that the UI renders generically, so integrations add buttons without touching UI code. `action(id, label, run, options?)` builds an action.
- An integration turns its playback evidence into one derived `PlaybackView` (ordered segments and total times). Core formats it and never takes it apart.
- Integrations own their loops: starting state, batching, paging, stopping and retries. There is deliberately no shared sync framework in core, and integrations have no way of their own to store library records.
- Integration contract (`contracts/integration.ts`): `IntegrationDefinition { snapshotValidator, recordMigration?, library, create(library, jobs) }`.
- Jobs (`services/jobs/state.svelte.ts`) are the reactive registry shown in the header's right column. Cross-tab exclusion uses Web Locks.
- Queue: only items linked to at least one followed feed are shown. A page is a tagged union (`presentation/queue/pages/page.ts`), resolved against the library with a fallback when it disappears. `createQueueState` owns page, search, status and selection; its setters are the only way to change the view and each resets the selection. Filters are plain `ItemFilter` predicates (`app/queries/items.ts`). A collaboration appears and counts once per filter.
- The grid is virtualized by rows with `@tanstack/virtual-core` (`ui/shared/virtual-grid.svelte.ts`). Details load for cards within 200 px of the viewport through a serialized, deduplicated queue.

## UI

The look is plain on purpose. The general rules are in `~/files/workspace/specs/frontend.md`; these are Qube's own.

- Header: the title, then Library, Backup, Snapshot and each integration's operations, stacked at the left without collapse controls. The backup folder's name is its own text beside the Backup heading. Active jobs have a reserved, right-aligned column, so a job that starts or finishes never moves the queue.
- Sidebar and queue scroll independently below the header. The queue header, with its selection controls, and the sidebar's Show all filters switch stay visible meanwhile.
- The sidebar shows only filters with unwatched videos until Show all filters is on. Its groups collapse. A priority is shown as its number and name, such as `1 All Checked`; a number outside 1–7 is shown alone.
- A feed category is the user's own classification of feeds; a filter group is a group of filter buttons in the sidebar. Do not call the latter a category.
- A category is created in an input that is always visible, with Enter or Save, and without an Add or Cancel button. Rename and Remove float over the category on hover and keyboard focus: they take no layout space, need no menu, and can be reached by focusing or tapping the category on a device without hover. Removing asks for confirmation that its feeds become Unassigned. Categories are ordinary controls with secondary actions, without a renderer of their own.
- All integrations share one item card, until one has a concrete need for its own.
- Card metadata is tinted by age: light red up to 6 hours, light orange up to 24 hours, light yellow up to a week. The thumbnail border and progress are blue for Watched, green for Watch Later, gray for Ignored and black for unset.
- Thumbnail state buttons are icons with accessible labels: a check mark for Mark Watched, a clock for Watch Later, a slashed circle for Ignored. They have a translucent background; a selected one is solid in its state's color with a white icon, on hover too.

## Snapshots and backup

- A file is gzip JSON `{ checksum, payload }`, named `qube-<chainId>-<12-digit sequence>.json.gz`; the payload is a full snapshot or an increment of `{ collection, id, value }` records. Version 6 is written; versions 1–5 still validate because folder recovery reads the head of every chain in the folder, but restore and replay require `snapshotVersion`.
- `checksum` is SHA-256 over canonical JSON (a JSON round trip, then recursively sorted keys).
- Export and restore are independent of automatic backup. Restore replaces the whole library, then reloads.
- Automatic backup (`app/services/backup`) reaches the outside world through one `BackupEnvironment`, so tests pass an in-memory one. Connection state is a separate IndexedDB `qube-backup`; files go in a `Qube backups` subfolder; every operation holds the Web Lock `qube:backup`.
- A run writes a full snapshot on the first backup, on each new local calendar day, and when delta continuity is lost (startup, replacement, missed notification, over 1000 pending commits); otherwise an increment. Planning (hashing) runs in a Web Worker; the written file is read back and its checksum verified before the checkpoint is saved.
- Memory: the planning worker runs in the dashboard's renderer process, so when it runs out of memory the whole dashboard crashes ("Aw, Snap!", error code 5), and it crashes again on every open while that full snapshot is still due. A full snapshot holds the received records, a JSON round-trip copy and the canonical string at once, several times the library's JSON size. The 65 MB library plans within a 1 GB heap; at 430 MB the worker died at about 1.85 GB.
- Automatic runs never prompt for permission and never start a new chain. Recovery from a folder is offered only while no folder is connected.

## Bilibili

### Endpoints

All requests go through `api/transport/request.ts` (cookies included, no cache, 15 s timeout). The behavior below was observed live; it is evidence, not a documented guarantee.

| Purpose               | Endpoint                             | Notes                                                                                                                                           |
| --------------------- | ------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Account and WBI keys  | `/x/web-interface/nav`               | Code `-101` or `isLogin: false` means signed out. Signing keys come from `wbi_img`.                                                             |
| Watch history         | `/x/web-interface/history/cursor`    | `ps=30`; 50 or 100 returns `-400`. Only `business = archive` rows are supported. `progress = -1` means completion; the denominator is the part. |
| Followed creators     | `/x/relation/followings`             | Page size is capped at 50.                                                                                                                      |
| Aggregate activity    | `/x/polymer/web-dynamic/v1/feed/all` | 20 per page. Only `DYNAMIC_TYPE_AV` entries become videos. `module_author.pub_ts` is a decimal string.                                          |
| Video details         | `/x/web-interface/view`              | Owner plus staff, parts, `pubdate`. Codes `-404` and `62002` mean unavailable or private.                                                       |
| One creator's uploads | `/x/space/wbi/arc/search`            | WBI-signed, `ps=50` accepted. Offset pagination can shift if the list changes.                                                                  |

Each endpoint module unwraps the envelope with `responseData`, checks consumed fields with Zod, and applies cross-row policy in its `normalizeX`. History skips malformed rows; the other lists reject the whole page.

### Data and reconciliation

- Bilibili fields on core records are optional when persisted; read them through `normalizeFeedStatus` and `normalizeAccountStatus`. `feedIds`, `headIds` and `seenIds` hold keys despite their names, because renaming would change the persisted shape.
- An item's creators are stored as `{ identity, metadata }` only, enforced by `creatorOf` in item reconciliation.
- A snapshot not newer than the stored `fetchedAt` is ignored. Partial snapshots add but never retire parts or remove creators; a complete part list marks missing CIDs inactive and keeps them. A CID keeps its identity across title, order and duration changes. Unknown values never erase known ones.
- Ignored always stays Ignored. An item becomes Watched only from completion evidence with a complete inventory where every active part is complete; partial progress is never rounded up. A new active CID reopens a Watched item, except on the first detail load.
- History evidence is written with `completionVerified: false`, so history never promotes an item to Watched. Validating completion evidence live is a precondition for changing that.

### Sync

- A personalized fetch for an unknown account raises `UnknownAccountError`, and the user confirms the account before anything personal is fetched. History and dynamics accept a page only if the same approved account is signed in before and after it.
- Accounts and feed uploads use optimistic revisions: the caller passes the revision it read, the write is rejected if it differs, and multi-page loops continue from the returned status.
- Followings are collected in full, then committed once; `followed` is the union across approved accounts.
- Dynamics drive global discovery, with the scan planned by pure functions in `app/sync/dynamics/scan.ts`. Creator uploads load only for the open feed. The user follows roughly 630–700 creators, so never sweep per-creator upload lists automatically.
- A five-minute timer runs the refresh (history, followings, dynamics) when due. One `LoadGate` per runtime holds the Web Lock `qube:bilibili:load`, so only one tab loads at a time.

## Invariants worth protecting

- Identity is `(integration, id)`. Never merge records by title, and never treat viewing time or post time as `publishedAt`.
- Network first, then one transaction. A cursor or coverage advance commits together with the records it describes.
- Spread the previous record when writing, so unknown extension fields survive.
- Pass plain objects to storage, never Svelte proxies (a proxied feed once caused a `DataCloneError`).
- Nothing is deleted by sync. Only category removal and whole-library restore remove records.
- Automatic operations never prompt for permission, approve an account, or start a new backup chain.
- UI components own DOM concerns only; business rules live in controls, services and integrations.

## Lessons

- TypeScript accepts a wider object where a narrower type is expected, and `looseObject` schemas keep its extra fields, so a whole record can end up persisted inside another. This happened when the feed-videos loader passed full feed records, upload lists included, as video creators; one 4,850-video feed grew the library from 74 MB to 428 MB and the backup worker ran out of memory. Build persisted sub-objects field by field, as `creatorOf` does.
- Migration markers outlive deleted converters, so reusing a version number skips the migration on the user's database. Check the version table first.
- Diagnosing an "Aw, Snap!": Brave's crash reports are minidumps whose `v8-oom-*` annotations (readable with `strings`) name the isolate, the heap sizes and the JavaScript stack. To measure the real library, rebuild it from the backup folder with `decodeSnapshot` and `replayChain` in Node.
- Tests compile `.svelte.ts` in server mode, where effects do not run, so anything driven by `$effect` (the virtual grid, the queue page fallback) is only checked in Brave.

## Testing

- Tests mirror source paths and run in Node with `fake-indexeddb`. `npm test` preloads `tests/svelte-loader.ts`, so `.svelte.ts` modules import normally. Browser globals (`navigator.locks`, `localStorage`, `fetch`) are stubbed per test. There are no component tests for `src/ui`.
- Shared helpers: `tests/src/data/fixtures.ts`, `tests/src/data/library/fixtures.ts` (`testLibrary`), `tests/src/app/services/backup/fixtures.ts`, `tests/integrations/bilibili/{fixtures,library,read-items}.ts` and `tests/integrations/bilibili/api/fixtures.ts`.
