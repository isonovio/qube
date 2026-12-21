# Qube — AI context

This file describes the repository as it is now. When code changes, rewrite the affected section in place; do not append dated notes, since git holds the history. Unfinished work lives in TODO.md.

## Purpose

Qube (queue + YouTube) is a personal, local-first video queue that lives in a browser extension. It imports what the signed-in user has watched, whom they follow, and what those creators have published, keeps that in a local library that outlives the platform's own history window, and presents a triage queue: what is new, from which feeds, and whether it is watched, saved for later, or ignored.

- Bilibili is the only integration today. YouTube, Nebula and richer feed types are backlog; the core is written to stay integration-neutral.
- Qube imports platform state through the user's existing browser session. It does not observe playback, embed a player, run a server, or write anything back to the platform. Videos open on their platform.
- The user organizes feeds with a priority (1–7 or none) and one optional category, and triages items with one exclusive state.
- The library is protected by automatic incremental backups to a user-chosen folder, plus manual snapshot export and whole-library restore.

## Working agreement

- Read TODO.md first.
- Plan first, then implement one small, reviewable checkpoint at a time. Edit only; never stage or commit. The user reviews and commits, and commits mark audited code.
- Report validation for each checkpoint: `mise run verify` (type check, lint, tests, format check), and `mise run build` when bundling could be affected.
- Tests are not browser verification. The user verifies behavior in Brave Beta; put pending verification items in TODO.md and remove them once confirmed.
- A change to a persisted shape (IndexedDB records, snapshot format, backup state) is its own checkpoint, separate from refactors, with the migration approach agreed first.
- Keep README minimal; give review and preview instructions in chat.

## Stack and commands

- WXT 0.21 (Manifest V3), Svelte 5 runes, Tailwind 4, TypeScript in strict mode with `noUncheckedIndexedAccess` and `verbatimModuleSyntax`.
- Libraries: `zod/mini` for runtime schemas, `idb` for IndexedDB, `@noble/hashes` (SHA-256 checksums, MD5 for Bilibili WBI signing), `@tanstack/virtual-core` for the queue grid. `@types/wicg-file-system-access` types the folder and file pickers and handle permissions.
- Node 24.22.1 pinned by mise; npm lockfile.

| Task           | Command                                                                                                 |
| -------------- | ------------------------------------------------------------------------------------------------------- |
| Everything     | `mise run verify` (check, lint, test, format:check, in that order)                                      |
| Type check     | `mise run check` (wxt prepare, then svelte-check)                                                       |
| Lint           | `mise run lint` (ESLint with `eslint.config.js`, then dependency-cruiser with `.dependency-cruiser.js`) |
| Tests          | `mise run test` (Node test runner with type stripping and the Svelte preload, `tests/**/*.test.ts`)     |
| Format / check | `mise run format` / `mise run format:check` (Prettier, also covers Markdown)                            |
| Build          | `mise run build`, output in `.output/chrome-mv3`                                                        |
| Dev server     | `mise run dev`                                                                                          |

- Load `.output/chrome-mv3` as an unpacked extension in Brave Beta. After rebuilding, reload it at brave://extensions and refresh the dashboard.
- Folder backups need the File System Access API: enable brave://flags/#file-system-access-api and relaunch.
- Formatting: four spaces, double quotes, semicolons, trailing commas, print width 180.
- Comments: none by default, in refactors too. Write one only where the reason for the code cannot be seen from the code (a cast, an error-handling order, a transaction constraint), in one line. Do not describe what a type, field or function is.
- Imports inside one directory are relative (`./x.ts`). Anything outside the current directory is imported through the aliases `#src/*`, `#integrations/*` and `#tests/*`, declared under `imports` in `package.json` and resolved natively by Node, TypeScript and Vite. Every local import names the file with its extension (`.ts`, `.svelte.ts`, `.svelte`). Lint forbids `../` specifiers and missing extensions. There is no CI yet.
- ESLint runs the recommended JavaScript and eslint-plugin-svelte rule sets and typescript-eslint's recommended type-checked set, plus `switch-exhaustiveness-check` so a `switch` over a tagged union must cover every case. Type information is used for `.ts` and `.svelte.ts` files; it is off for `.svelte` components, where ESLint sees other components as `any` and svelte-check does the type checking. Exceptions, each for a reason: `unbound-method` is off because factories hand their methods around as values; `require-await` is off because async functions implement promise-returning interfaces; a caught value may be passed to `reject`; `test` from `node:test` may be called without awaiting; and in tests `no-base-to-string` and `only-throw-error` are off because tests print stubbed request inputs and throw non-errors on purpose. Other local choices: `_`-prefixed names and rest siblings may be unused, empty `catch` blocks are allowed, and `svelte/prefer-svelte-reactivity` is off because the Sets in `.svelte.ts` modules are immutable derived values or deliberate non-reactive bookkeeping. Imports are sorted by `simple-import-sort` into blank-line-separated groups: side-effect imports, `node:` builtins, packages, aliases (`#src`, then `#integrations`, then `#tests`), then `./`. Run `npx eslint --fix .` to apply the order.

## Runtime shape

- The background service worker only opens the dashboard tab when the toolbar action is clicked. Everything else (sync, storage, backup) runs in the dashboard page and only while it is open.
- The only host permission is `https://api.bilibili.com/*`. Requests use the browser's Bilibili cookies (`credentials: "include"`). No credentials or raw API payloads are stored.
- Entry: `src/entrypoints/dashboard/App.svelte` calls `createApp()` and renders `ui/Dashboard.svelte` with the returned `DashboardController`.

## Repository map

```
src/data/models        persisted record shapes and their Zod schemas
src/data/library       in-memory collections, sync queries, transactional updates, storage contracts
src/data/storage       IndexedDB implementation of those contracts, write tracking
src/data/snapshot      snapshot format, pure arithmetic, library capture and restore preparation
src/data/filesystem    generic file and folder helpers (no domain knowledge)
src/app/contracts      the few types shared across a boundary: control descriptors, views, playback view, integration contract
src/app/services       storage connection, cross-tab notifications, reactive library, jobs, backup, export, restore
src/app/queries        pure functions over views: item filters and ordering, feed ordering and grouping, unwatched counts
src/app/controls       stateful user actions (items, feeds, categories, backup, export, restore, metadata)
src/app/presentation   builds view models for header, sidebar, queue and cards
src/app/composition    createApp, plus the single file that imports concrete integrations
src/ui                 Svelte components that render view models and control descriptors
integrations/bilibili  api/ (transport, endpoints, schemas, adapters), data/ (models, queries, reconciliation, updates), app/ (sync, controls, presentation, runtime)
tests/src, tests/integrations   mirror both source roots, `.test.ts` suffix
```

Dependency rules. They are enforced by dependency-cruiser, which `mise run lint` runs over `src` and `integrations` with the rules in `.dependency-cruiser.js`. It resolves the `#` aliases and counts type-only imports. Each rule there is one of the lines below; the Bilibili layers are a table (`bilibiliLayers`) of what each layer may import. Two general rules sit beside them: no runtime import cycle (the `Action` and `SecondaryActions` components, which render each other, are the one exception) and every local import resolves. When a layer or folder is added, add its rule there.

- `data` imports only `data`. `models` imports only `models`. `library` imports only `library` and `models`. `storage` implements contracts owned by `library`.
- Snapshot `arithmetic` and `format` are pure: no library, storage, filesystem or browser APIs. `filesystem` knows nothing about snapshots or backups.
- `app/contracts` imports only contracts, data models, and a short allow-list of types (library and storage contracts, the job registry).
- `app/services` and `app/controls` never import `presentation` or `composition`. Export and restore never import the backup service.
- `app/queries` is pure: it imports only app contracts, data models, data library queries and itself.
- `ui` imports other `ui` modules, and from `app` only with `import type`; it imports nothing from `data` or integrations. This one is an ESLint rule, because dependency-cruiser reads Svelte components after compilation, where type-only imports are gone.
- Only `src/app/composition/integrations.ts` imports a concrete integration. Integrations may import core models, library contracts, app contracts and the job and lock helpers.
- Inside Bilibili: `data` never imports `api` or `app`; `api` never imports `app`; adapters may use `data/models` types.

## Core data model

Every aggregate is `{ identity, metadata, status }` with `identity = { integration, id }`.

| Record             | Metadata (fetched traits)     | Status (user and sync state)                                            |
| ------------------ | ----------------------------- | ----------------------------------------------------------------------- |
| `AppItemRecord`    | opaque to core (`unknown`)    | `state`: `unwatched`, `watched`, `watch_later`, `ignored`               |
| `AppFeedRecord`    | `name`, `url`, `thumbnailUrl` | `followed`, `priority` (1–7 or null), `categoryId`, `metadataFetchedAt` |
| `AppAccountRecord` | `name`                        | empty in core; the record's presence means the account is approved      |
| `FeedCategory`     | `{ id, name }` (id is a UUID) | —                                                                       |

- A record is addressed by its key: `JSON.stringify([integration, id])`, built by `identityKey` and exposed as three branded string types, `ItemKey`, `FeedKey` and `AccountKey`, each minted only by `itemKey`, `feedKey` or `accountKey` (and their schemas `itemKeySchema` and so on). A plain string, a platform ID or the wrong kind of key does not type-check where a key is expected. Category keys are their plain `id`.
- Naming: `key` always means one of these composite keys; `id` means a platform-local ID (`identity.id`), a category ID, or a render ID on a view model or control (`ItemCardViewModel.id`, `ActionControl.id`). `Library`, `RecordUpdates`, the storage accesses and the queries (`itemByKey`, `feedByKey`, `accountByKey`) all take keys.
- Item states are mutually exclusive. Unwatched means unlabeled only; it excludes Watch Later.
- Shared constants have one home each: `feedPriorities` and `isFeedPriority` beside the feed model; `second`, `minute`, `hour` and `day` in `src/data/duration.ts`; `backupFolderName` in the backup directory module; the wording, tint and toggle icon of each item state in `presentation/queue/items/states.ts`; and Bilibili's `integrationId` and `isBilibili` in its `data/models/integration.ts`.
- Category names are trimmed and case-insensitively unique; "Unassigned" is reserved. Removing a category sets its feeds' `categoryId` to null in the same transaction.
- Schemas are Zod Mini `looseObject`s defined beside their models; TypeScript types are inferred from them. Unknown extension fields are preserved, which is how integrations keep their own fields on core records.
- Metadata describes the thing; status describes the user's relation to it and the integration's sync cursors. Derived views are never persisted.

The library has four collections: `items`, `feeds`, `accounts`, `categories`. `src/data/library/collection-kinds.ts` is the one place that lists them. `collectionKinds` gives each one its store name (the same in IndexedDB and in snapshot files), a label for messages, its schema and its key function. `RecordsByCollection` (the four arrays; `LibraryCollections` adds `revision`) and `ChangesByCollection` (`CommittedUpdate` adds `revision` and `replacement`) are mapped from it. Code that does the same thing to every collection goes through `eachCollection`, `recordsByCollection` or `changesByCollection`, whose callbacks are generic in the collection name so they need no casts: applying a committed update, building snapshot and increment records, parsing a snapshot for restore, and clearing the stores for a replacement all work this way.

Three kinds of code name the collections explicitly on purpose. `ReadAccess` and `WriteAccess` have one named method per collection, because that is the typed surface the rest of the code calls (so write tracking and the saves in a replacement name them too). `LibrarySchema`, `storeNames` and `create.ts` describe database version 13 and must not follow a table that can change. `committedUpdateSchema` and the snapshot format's collection list are wire formats, written out so a change to them is visible in review.

## Storage and update flow

IndexedDB database `qube`, version 13. Stores: `metadata` (numeric values under `revision`, `generation`, and `integration:<id>:records`), `itemRecords`, `feedRecords`, `accountRecords` (out-of-line keys equal to the identity key), and `categories` (keyPath `id`). Older database versions are rejected without mutation. There is no schema migration code.

Record migration infrastructure is kept on purpose, with no migration registered at present. Policy: once the user has migrated their data and verified it, remove that specific converter and keep the infrastructure for the next one. Do not flag it as dead code.

Used record migration versions, which stay recorded here after their converters are deleted. A new migration must use a higher version than the integration's last one; reusing a version is skipped as already applied on the user's database.

| Integration | Version | Purpose                                                                                                                                       |
| ----------- | ------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `bilibili`  | 1       | Record shape conversion; removed in `0a471bc`.                                                                                                |
| `bilibili`  | 2       | Creators reduced to `{ identity, metadata }`, removing feed records the feed-videos loader had copied into items; removed after verification. |

- `RecordMigration { integration, version, item, feed, account }` (`src/data/library/record-migration.ts`) is supplied through `IntegrationDefinition.recordMigration`. `createApp` passes the registered ones to `createStorageConnection`.
- `openLibrary` runs `migrateIntegrationRecords` after opening, in one transaction: for each migration whose version differs from the marker `integration:<id>:records`, it transforms that integration's item, feed and account records, rejects a changed identity, writes the marker, and bumps the revision once if anything changed. A failure rolls everything back and closes the connection, so it is retried on the next open. A marker newer than the build's version is an error.
- `migrateSnapshot(records, migrations)` (`src/data/snapshot/library/migrate.ts`) applies the same contract to snapshot records. It is deliberately unused: it is wired into restore only when a migration needs it, and that wiring is deleted with the converter once the user has migrated. Do not report restore bypassing migrations as a gap.

`Storage` (`src/data/library/access.ts`) is the persistence contract:

- `write(op)` opens one read-write transaction over all stores, checks the session's generation, runs `op` with transaction-scoped accesses, increments `revision`, and after commit publishes one `CommittedUpdate` (`{ revision, items, feeds, accounts, categories }`, each `{ upserts, deleted }`). A failed transaction publishes nothing.
- `replace(records)` clears and repopulates every collection and bumps both `revision` and `generation`. Each storage session captures the generation when it is created, so after a replacement every existing session (including the one that restored) can no longer write. The dashboard must reload.
- `snapshot()` reads all collections and the revision in one transaction. `revision()` reads the counter. There is no separate read transaction; tests inspect persisted state through `snapshot()`.

Mutations go through one path:

- `LibraryWriter.update(reconcile)` runs `reconcile(records: RecordUpdates)` inside a single write transaction.
- `RecordUpdates` offers `item`, `feed`, `account` and `category`, each taking a key and a `previous => next` callback, and rejecting a changed identity. It also offers `feeds()`, `categories()`, `accounts()` reads and `feedMetadata(feed, fetchedAt, onlyMissing)`, which only overwrites older feed metadata.
- Finish all network requests before calling `update`. Callbacks must not await network or timers, or the IndexedDB transaction auto-commits.
- Reads used for decisions before a fetch can be stale by the time of the write, so revision and cursor assumptions are re-validated inside the transaction.

Reading:

- `Library` (`src/data/library/library.ts`) gives `ready()`, synchronous `item(key)`, `feed(key)`, `account(key)` from memory, and `update`. Integrations receive it through `IntegrationDefinition.create(library, jobs)`.
- `createLibraryState` subscribes to committed updates, loads one snapshot, then applies consecutive deltas in memory. A revision gap or an invalidation triggers a fresh snapshot. Unchanged records keep their object identity.
- `createStorageConnection(migrations)` (`app/services/storage/connection.ts`) is created once in `createApp` and injected. It opens the database lazily (`storage()`), and owns the commit notifications: `subscribe(listener)` delivers this dashboard's commits and, after `start()`, those of other tabs over `BroadcastChannel("qube:commits")`, schema-validated. A revision check every 60 s and on tab visibility recovers missed messages by delivering `null`, which means "reload a snapshot". The library service and the backup service both subscribe through the connection.
- `createLibraryService` (`app/services/library/state.svelte.ts`) holds the collections in `$state.raw` and projects each record to an `ItemView` or `FeedView` through the integration registry, caching per record object in a `WeakMap`. It also provides the `LibrarySource` that `createLibrary(source)` (`data/library/library.ts`) is built on: the current collections, `ready()` and `storage()`. The library keeps the first storage it opens, so a write that started before a replacement cannot land in the replaced library.

## App layer

Naming: a View is an integration-neutral projection of a record; a ViewModel describes rendering; a Controller owns interaction state and lifecycle; a Service is a shared capability; a Control is a user-action owner. Factories are named `createX` and exported factories declare their return type. Stateful modules are closures over Svelte `$state` and use the `.svelte.ts` suffix.

Dependencies are passed as the typed objects that own them, narrowed with `Pick` or a small structural type, not as bags of callbacks: the card builder takes the item control, the selection controller, the visible-metadata service and a `CardScope`; the queue header takes the `QueueState`; the sidebar and the active-feed watcher take the queue controller.

Narrowing: a consumer that needs part of a dependency writes `Pick` at its own signature. A cut that recurs gets a name declared with the provider, and the provider is composed from it: `Storage` extends `SnapshotReader` and `LibraryReplacer` (`data/library/access.ts`), and Bilibili's `AccountReader` is declared beside `accountStatus`. A factory's interface holds what its consumers use; lifecycle that only the composer calls is added on the return type (`createStorageConnection` returns `StorageConnection & { start; dispose }`). Record aggregates are declared directly as `{ identity, metadata, status }`, and callers that need fewer fields pick them.

Where types live: what a factory provides is an explicit interface declared in the same module as the factory (`ItemActions` beside `createItemControls`, `QueueViewModel` beside `createQueueController`, `SidebarViewModel` beside `createSidebarViewModel`, `DashboardController` beside `createApp`). A type shared by several producers sits beside them (`QueuePage` in `presentation/queue/pages/page.ts`, `ItemFilter` in `app/queries/items.ts`, `RestoreCandidate` in `services/restore/candidate.ts`). Only `src/data/models` and `src/app/contracts` are central, and the latter holds just the cross-boundary types.

- Control descriptors (`contracts/controls.ts`): `ActionControl`, `TextControl`, `InputControl`, `ToggleControl`, grouped into `ControlGroup { id, title?, controls, error? }`. Header, sidebar and queue header are all lists of these; the UI renders them generically, so integrations add buttons without touching UI code. `action(id, label, run, options?)` builds an action, where the options are `available` (true when omitted), `selected`, `title`, `icon` and nested `actions`; `text(id, value)` builds a text control.
- Integration contract (`contracts/integration.ts`): `IntegrationDefinition { snapshotValidator, recordMigration?, library: LibraryProvider, create(library, jobs) }`. The runtime provides `id`, `controls()`, `feedControls(identity)`, `openFeed(identity | null)`, `needsMetadata(record)`, `loadMetadata(record)`, `start()`, `dispose()`. `LibraryProvider` provides `projectItem(record)` and `feedLoadState(record)`.
- Views (`contracts/library.ts`): `ItemView { identity, metadata { title, url, thumbnailUrl, publishedAt }, status, feeds [{ key: FeedKey, name }], sortTime, playback }` and `FeedView { identity, metadata, status { followed, priority, categoryId, itemsLoadState } }`.
- Jobs: `createJobs()` (`services/jobs/state.svelte.ts`) makes the reactive registry shown in the header's right column. It is created once in `createApp` and injected into services, controls and integrations. `jobs.set(id, job | null)` sets one directly; `createJobControl(jobs, id)` adds phases (idle, running, disposed), an optional Stop, and `shouldStop()`. IDs in use: `library`, `backup`, `details`, `export`, `restore`, `backup-recovery`, `bilibili`, `feed:<feedKey>`.
- `runExclusive(name, op, locks, skipIfBusy)` wraps a Web Lock so an operation runs in one tab at a time.
- Operation state (`services/operations/operation.svelte.ts`): `createOperation()` owns one user-started async action as a typed state, `idle`, `running`, `succeeded { message }` or `failed { message }`. `run(work, failure)` ignores a call while one is in flight, stores the outcome, and tells the caller whether the work completed. `clear()` forgets a finished outcome. Controls expose that state (`ExportControl.state`, `BackupActions.action`, `FeedPreferences.priority` and `.category`) and presentation reads it through `isRunning`, `failureMessage` and `successMessage`. Use it for new controls in place of a busy flag plus an error string.
- A control with a richer lifecycle defines its own union beside its factory. `RestoreControl.state` is `idle`, `preparing`, `failed { message }`, `ready { selection, failure }` (awaiting confirmation; `failure` reports an attempt that did not commit, and the selection stays for a retry) or `restoring { selection }`. Presentation reads it through `restoreBusy`, `restoreFailure` and `restoreSelection`.
- Backup has two states with one owner each. `BackupActions.status` is written only by the backup service: `connection` (the folder and last save time, or null) and `run` (`idle`, `running` or `failed { message }`) for automatic runs. `BackupActions.action` is the operation state of the folder action the user last started.
- `LibraryView.status` is `loading` (the first load and each explicit refresh), `ready` or `failed { message }`. A background update that succeeds turns `failed` back into `ready` and never enters `loading`.
- The item control keeps a list of pending item keys plus the last error, because several items can be saving at once.
- `CategoryControl` holds the two drafts (`newName`, and `renaming` while a rename is open) and one operation state shared by `create`, `rename` and `remove`.
- Controls: `items` (single and bulk state changes), `feeds` (priority, category), `categories` (create, rename, remove; two instances, one for the queue header and one for the sidebar), `metadata` (serialized, deduplicated detail loading), `backup`, `export`, `restore` (shared by file restore and folder recovery).
- `createApp` builds jobs and the storage connection → registry → library service → integration runtimes → controls → queue controller and sidebar view model, and owns `start()` and `dispose()`. No module holds mutable state at top level; shared state is created here and passed down.

## Queue behavior

- The queue only shows items linked to at least one followed feed. Unfollowed feeds and their items stay stored but hidden.
- Pages (`presentation/queue/pages`): all followed feeds, one priority (or none), one category (or Unassigned), one feed. `QueuePage` (`page.ts`) is plain data, a union tagged by `kind`; pages are compared with `samePage`, and `pageId` is only a render ID. `resolvePage(page, library)` (`resolve.ts`) returns the title, the scope filter and the header sections, or null when the page no longer exists. Then `fallbackPage` applies: an unfollowed feed goes to All, a removed category goes to Unassigned.
- Pipeline: page scope → search → status counts → status filter → sort. Each step is an `ItemFilter`, a plain predicate over an `ItemView` (`app/queries/items.ts`), applied by `filterItems`. Every page's scope is `followedFeedsFilter(feeds, accepts?)`: items in at least one followed feed that the page accepts. Search is a case-sensitive literal substring of the title with no trimming. The status choices are All, Unwatched (default), Watch Later, Watched, Ignored, each an exact match; their counts reflect scope and search but not the selected status.
- Sort: `sortTime` descending, unknown last, item key as tie-break. A collaboration appears once.
- Cards: thumbnail, title, creators (clickable only if followed), date, three state toggles (clicking the active one returns to unwatched), and a playback bar. Metadata background is tinted by age: under 6 h red, under 24 h orange, under 7 d yellow. Thumbnail border and progress fill are blue for Watched, green for Watch Later, gray for Ignored, black otherwise.
- `createQueueState(library, items)` (`presentation/queue/state.svelte.ts`) owns what the queue shows: the page, search and status, the derived `resolved` page, `counts` and `visible` items, and the selection controller. Its three setters (`select`, `searchFor`, `selectStatus`) are the only way to change the view, and each resets the selection. The queue controller adds the page fallback, the clock, metadata loading and the view model.
- Multiselect: Select all covers every filtered item, including unmounted ones. Bulk actions (Mark Watched, Watch Later, Ignore, Unset Status) run in one transaction. Changing page, search or status resets selection and scroll.
- Sidebar: each filter shows its count of unwatched items. A collaboration counts once for All, once per matching priority and category, and once per linked followed feed. "Show all filters" is off by default, so only filters with a positive count appear. Groups in order: ALL, Priority, Categories (with an always-visible create input; Rename and Remove appear on hover or focus; removal asks for confirmation), followed feeds grouped by priority, and New (visible feeds whose upload history is not started or partial).
- Feed page header: linked title and avatar, priority buttons, category assignment, then the integration's feed controls. A category page lists its member feeds.
- Details load automatically: a card within 200 px of the viewport asks the metadata control, which checks the integration's `needsMetadata` and loads through a serialized, deduplicated queue. Visible cards are rechecked every 60 s. A failure stays on the card until Retry.
- The grid is virtualized by rows (minimum column width 288 px, 16 px gap, three rows of overscan).
- Header: Library (Refresh), Backup, Snapshot, then integration groups, stacked vertically; active jobs occupy a reserved right-hand column.

## Snapshots, export, restore and backup

File format (`src/data/snapshot`):

- A file is gzip-compressed JSON `{ checksum, payload }`. The payload is `{ format: "qube-backup", version: 6, chainId, sequence, createdAt, kind: "snapshot" | "increment", previousChecksum, records: [{ collection, id, value }], deleted: [recordKey] }`.
- Collections written today: `itemRecords`, `feedRecords`, `accountRecords`, `categories`. The schema also accepts versions 1–5 and older collection names. This is needed: folder recovery reads the head file of every chain to find the newest, so a folder that still holds an old chain must validate. Restoring or replaying the selected chain requires the current version, named once as `snapshotVersion` in `models/file.ts`.
- `checksum` is SHA-256 over canonical JSON (JSON round trip, then recursively sorted keys). Validation never replaces the checksummed payload with a parsed copy.
- Filenames are `qube-<chainId>-<12-digit sequence>.json.gz`.
- `arithmetic/`: `createSnapshot`, `createIncrement` (diffs record hashes against the previous head; returns null when nothing changed), `replayChain` (verifies checksums and chain continuity).
- `library/`: `captureSnapshot`, `deltaRecords`, `prepareRestore` (requires a version-6 full snapshot; checks keys against identities, feed priority range, category references, and each integration's `snapshotValidator`; returns detached records and preview counts), and `restoreSnapshot` (revalidates, then `storage.replace`).

Export and restore are independent of automatic backup:

- Export captures one consistent snapshot as sequence 1 of a fresh chain and downloads it.
- Restore: pick a `.json.gz`, preview the date and counts, confirm, replace the whole library (no merging), then reload the page. Other open dashboards are write-fenced by the generation check and must be reloaded.

Automatic backup (`src/app/services/backup`):

- The service reaches the outside world through one `BackupEnvironment` (`services/backup/environment.ts`): the saved connection, the folder's files, the planning worker and the cross-tab lock. `browserBackupEnvironment` is the real one and the default; tests pass an in-memory one. `startBackups` and the folder functions (`selectBackupDirectory`, `disconnectBackupDirectory`, `clearOldBackups`) all take it.
- Connection state lives in a separate IndexedDB `qube-backup` (store `settings`, key `active`): `{ directory handle, chainId, checkpoint, lastSavedAt }`. Files go in a `Qube backups` subfolder of the chosen folder. Every backup operation runs under the Web Lock `qube:backup`.
- Each committed update is pushed to an in-memory `BackupQueue` and schedules a run after one second; a 60 s interval also runs it. A run writes a full snapshot on the first backup, on a new local calendar day, or when delta continuity is lost (startup, library replacement, missed notification, more than 1000 pending commits); otherwise it writes an increment built from the queued deltas.
- Update flow: validate the previous file against the checkpoint → capture or batch → plan in a Web Worker (hashing) → write → read back and verify the checksum → save the checkpoint → acknowledge the queue.
- Choosing a folder: the same folder with an intact checkpoint keeps its chain; a missing folder or checkpoint file (`NotFoundError`) on explicit selection starts a new chain; other errors propagate and leave state unchanged. Reconnect re-requests permission and then applies the same validation. Automatic runs never prompt and never reset the chain.
- Disconnect deletes only the connection state. "Open backup folder" opens a native file dialog starting in the subfolder, because the browser offers no reveal action.
- "Clear older backups" asks for confirmation, validates the retained chain and every deletion candidate, then removes files older than the latest snapshot in the current chain only.
- Recovery is offered only while no folder is connected. Choose the parent folder; Qube groups files by chain, picks the chain whose head is newest (a tie is an error), walks back to its latest snapshot, replays, and previews. On confirmation it rereads the folder, rejects changed content, replaces the library, then saves the connection with a new chain ID and reloads. If connecting fails after the restore committed, the user is warned and can choose the folder again.

## Bilibili integration

### Endpoints

All requests go through `api/transport/request.ts` (cookies included, no cache, 15 s timeout). Field behavior below was observed live in the user's browser; it is evidence, not a documented guarantee.

| Purpose               | Endpoint                             | Parameters                                                      | Notes                                                                                                                                                                        |
| --------------------- | ------------------------------------ | --------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Account and WBI keys  | `/x/web-interface/nav`               | —                                                               | `mid` is numeric; code `-101` or `isLogin: false` means signed out. Signing keys come from `wbi_img`.                                                                        |
| Watch history         | `/x/web-interface/history/cursor`    | `max`, `view_at`, `type=all`, `ps=30`, `business` with a cursor | `ps` of 50 or 100 returns `-400`. Only `business = archive` rows are supported. `progress = -1` means the platform reports completion. The progress denominator is the part. |
| Followed creators     | `/x/relation/followings`             | `vmid`, `pn`, `ps=50`, `order=desc`                             | Page size is capped at 50.                                                                                                                                                   |
| Aggregate activity    | `/x/polymer/web-dynamic/v1/feed/all` | `type=video`, `platform=web`, `offset`                          | 20 entries per page. Only `DYNAMIC_TYPE_AV` entries become videos; reposts and blocked entries are skipped. `module_author.pub_ts` is a decimal string.                      |
| Video details         | `/x/web-interface/view`              | `bvid`                                                          | Owner plus staff, `pages` (cid, page, title, duration), `pubdate`. Codes `-404` and `62002` mean unavailable or private.                                                     |
| One creator's uploads | `/x/space/wbi/arc/search`            | `mid`, `pn`, `ps`, `order=pubdate`, signed                      | WBI-signed. `ps=50` is accepted. Offset pagination can shift if the list changes.                                                                                            |

Every endpoint module follows one shape: `responseData(payload, describe)` unwraps the `{ code, data }` envelope and turns a failure code into that endpoint's message; Zod schemas check the fields that are consumed; small parse functions handle one row or one page; and the exported `normalizeX` assembles the result and applies the cross-row policy (duplicates, page consistency). Shared pieces live in `api/schemas/fields.ts`: `bvidSchema`, `midSchema`, `nonBlankSchema`, `imageUrl` (absolute or protocol-relative addresses, always returned as https) and `secondsToTime` (Unix seconds as a number or decimal string, to milliseconds). `videoUrl(bvid)` lives with the video model. History skips malformed or unsupported rows; followings, dynamics and uploads reject the whole page.

### Models

- Video: `identity.id` is the BVID. Metadata holds `url`, `title`, `thumbnailUrl`, `publishedAt`, `activityAt`, `creators` (each `{ identity, metadata }`), `parts { complete, entries }` and `observation { firstSeenAt, fetchedAt, completeFetchedAt }`. A part is identified by CID and carries `position`, `durationSeconds` and `observation { active, firstSeenAt, lastSeenAt, contentChangedAt }`.
- Video status adds `playback { parts: { [cid]: { latestPlayback, completedAt, reportedCompletedAt } }, unattributed }` and `knownPartIds`.
- Creator feed: `identity.id` is the MID. Status adds optional `uploads { revision, fetchedAt, headIds, history { pageSize, nextPage, total, seenIds } }`.
- Account: `identity.id` is the MID. Status adds optional `revision`, `followings { feedIds, fetchedAt }`, `history { latestViewedAt, cursor, seenCursors, pages, stopReason }`, and `dynamics { coverage { startAt, endAt, olderOffset }, pending }`.
- These extensions are optional when persisted. Read them through `normalizeFeedStatus` and `normalizeAccountStatus`, which supply defaults without changing the stored shape. `normalizeFeedStatus` also reads an upload cursor saved without a page size as 30 rows per page; new loads use `uploadPageSize` (50), and every fetch and batch states its page size explicitly. `asBilibiliVideoRecord` narrows an item with a shallow check.
- `feedIds` holds `FeedKey`s and `headIds` and `seenIds` hold `ItemKey`s, typed that way by their schemas. The field names still say "Ids" because renaming them would change the persisted shape. `videoKey(bvid)` and `bilibiliAccountKey(mid)` build keys from platform IDs.
- Transient inputs, never persisted: `VideoSnapshot` (one observation of a video, with `creatorsComplete` and `partsComplete` flags), `PlaybackUpdate`, `HistoryVideoUpdate`, `FeedVideoBatch`.

### Reconciliation rules

Metadata (`data/reconciliation/video/metadata.ts`):

- A snapshot whose `fetchedAt` is not newer than the stored one is ignored. `fetchedAt` is captured before the request starts.
- A creator is stored as `{ identity, metadata }` only (`creatorOf` in `data/models/feed.ts`), whatever the snapshot carried.
- Partial snapshots add or update but never retire parts or remove creators. A complete part list marks missing CIDs inactive and keeps them; a complete creator list replaces the creators.
- A CID keeps its identity across title, order and duration changes. A changed known duration sets `contentChangedAt`; learning a previously unknown duration does not.
- Unknown publication date, thumbnail or duration never erase known values. `activityAt` only moves forward. `completeFetchedAt` is set only when both lists were complete.

Status (`data/reconciliation/video/status.ts` and `snapshot.ts`):

- Ignored always stays Ignored. Manual state changes are plain edits and do not touch playback evidence.
- Playback is merged per CID by newest `viewedAt`; `completedAt` and `reportedCompletedAt` only move forward.
- Evidence counts as completion only if it is not marked `completionVerified: false`, its part is known, it does not predate that part's `contentChangedAt`, the durations agree, and either completion was reported or position equals a positive duration. Partial progress is never rounded up.
- The item becomes Watched only when the update carried completion evidence and the inventory is complete, non-empty, and every active part is complete.
- A Watched item returns to Unwatched when an active CID appears that is not in `knownPartIds`. This does not apply when the previous inventory was incomplete, so the first detail load cannot reopen an item. Watch Later is not changed by new parts.
- History evidence is always written with `completionVerified: false`, so history never promotes an item to Watched today. Validating completion and replay evidence live is a precondition for changing that.
- A history row for an existing video keeps the stored metadata and only fills a missing thumbnail. A new video gets partial metadata, and its creators are saved only if no feed record exists yet.
- `writeVideoSnapshot` reconciles the item and refreshes its creators' feed metadata in the same transaction.

### Sync workflows (`app/sync`)

- Account approval: a personalized fetch for an unknown account throws `UnknownAccountError`; the UI asks the user to confirm, saves the account, and reruns the requested load. Nothing personal is fetched for an unapproved account.
- Account checks (`app/accounts/checks.ts`): every workflow starts with `signedInAccount(library)`, which returns the account and its saved status or raises `UnknownAccountError`. History and dynamics fetch each page through `fetchWithAccountChecks`, which accepts the result only if the same approved account is signed in before and after. Followings checks only after each page, because a full follow list is many pages and a check before each would double its identity requests. None of this is atomic on the server side, so every write also checks inside its transaction that the account exists.
- Optimistic writes follow one convention for accounts (`applyAccountUpdate`) and feed uploads (`applyFeedVideos`): the caller passes the revision it read (for accounts, on the status it derived), the write is rejected if the stored revision differs, and otherwise the stored revision is incremented and the stored status returned. A multi-page loop continues from the returned status and never increments a revision itself.
- History: `recent` restarts from the newest page, `resume` and `older` continue from the saved cursor, `all` loops with a 500 ms pause, and `refresh` walks from the newest page until it passes `latestViewedAt`. Empty pages, missing cursors and repeated cursors stop the walk with a `stopReason`. Each page commits its items and the account status together.
- Followings: all pages are collected first (consistent totals, no repeats, count reaches the total) and then committed once: feed metadata, the account's `feedIds`, and each affected feed's `followed` recomputed as the union across all approved Bilibili accounts. The automatic refresh skips this if it ran within the last hour.
- Dynamics: the decisions are two pure functions in `app/sync/dynamics/scan.ts`. `planScan` picks what to fetch next (an unfinished scan, then newer activity, then older activity) and `advanceScan` turns one fetched page into the next dynamics status; `refreshDynamics` is the loop that fetches, applies and writes. Coverage is a time window. The first run covers seven days; later runs fetch from the saved end to now and extend backwards to seven days if needed. An unfinished scan is saved as `pending` and resumed. Each run is limited to 50 pages or 60 seconds. Pages without usable dates or with repeated offsets fail without advancing coverage. Dynamics snapshots are partial: no parts, incomplete creators, no `publishedAt`, and `activityAt` from the post time.
- Creator uploads run only for the feed that is open: `latest` (page 1, 50 rows, restarts the cursor), `older` (next page at the cursor's page size), `all`, and `refresh` (from page 1 until it overlaps `headIds`). Writes check `uploads.revision`. Opening a feed page triggers one automatic refresh. Signing keys are fetched once per multi-page operation.
- Details: `needsMetadata` is true when the thumbnail, publication date or complete part list is missing, or when the last complete fetch is older than 24 hours.
- Scheduling: while the dashboard is open, a five-minute timer runs `refresh` (history, then followings, then dynamics) if due according to `localStorage["qube:bilibili:refresh"]`. A failed step is reported and the next step still runs; an unknown account stops the run.
- Exclusion: one `LoadGate` per runtime (`app/services/load-gate.svelte.ts`) owns it. `gate.run(work, automatic)` ignores a call while this dashboard is already loading and holds the Web Lock `qube:bilibili:load` across tabs; when another tab holds the lock, automatic work is skipped and manual work is rejected with an error. `gate.busy` disables every Bilibili button. The global control and the open feed's control share the gate.
- Control state: `BilibiliControl.state` is `idle`, `loading { load }`, `confirming { account, load, failure }` (the signed-in account awaits approval; confirming approves it and starts the same load again) or `failed { message }`. Each load is its own method (`refresh`, `loadRecentHistory`, `loadOlderHistory`, `loadAllHistory`, `loadFollowedFeeds`; on the feed control `loadLatest`, `loadOlder`, `loadAll`, `refresh`), backed by a small table that says what the load does and whether its job offers Stop. The automatic refresh is internal to the control's timer. Step failures inside a refresh are collected and reported when the run ends. The feed control exposes the shared operation state.
- Scale: the user follows roughly 630–700 creators. Never sweep per-creator upload lists automatically; global discovery comes from dynamics.

### Presentation (`app/presentation`)

- `itemView` maps a video to `ItemView`. `sortTime` is the latest of `publishedAt ?? activityAt` and any part's `contentChangedAt`. The card prefixes the date with "Updated" when `publishedAt` is unknown.
- `videoProgress` builds the playback view: one segment per active part in position order, weighted by duration when all are known. Stale or mismatched evidence shows as unknown; missing evidence counts as zero. With no active parts it falls back to recorded evidence. The whole-item total is null unless the inventory is complete.

## Invariants worth protecting

- Identity is `(integration, id)`. Never merge records by title, and never treat viewing time or post time as `publishedAt`.
- Core code never imports an integration and never interprets integration fields. Integration-specific evidence stays in the integration.
- Network first, then one transaction. A cursor or coverage advance commits together with the records it describes, and its revision assumption is checked inside that transaction.
- Spread the previous record when writing, so unknown extension fields survive.
- Pass plain objects to storage, never Svelte proxies (a proxied feed once caused a `DataCloneError`).
- Do not persist derived views, credentials, or raw API rows.
- Nothing is deleted by sync. Unfollowed feeds and their items are retained; only category removal and whole-library restore remove records.
- Automatic operations never prompt for permission, approve an account, or start a new backup chain.
- UI components render view models and control descriptors and own DOM concerns only; business rules live in controls, services and integrations.

## Testing

- Tests mirror source paths and run in Node with `fake-indexeddb`. Shared helpers: `tests/src/data/fixtures.ts`, `tests/src/data/library/fixtures.ts` (`testLibrary`), `tests/src/app/services/backup/fixtures.ts`, `tests/integrations/bilibili/{fixtures,library,read-items}.ts`, and `tests/integrations/bilibili/api/fixtures.ts`.
- `npm test` preloads `tests/svelte-loader.ts` with `--import`. Its hook compiles every `.svelte.ts` module with `svelte/compiler` in server mode, so tests import such modules with ordinary static imports. In server mode `$state` is a plain variable and effects do not run.
- Browser globals (`document`, `navigator.locks`, `localStorage`, `fetch`) are stubbed by hand per test. There are no component tests for `src/ui`.
- Modules without a direct test include the queue controller, `createApp`, the virtual grid and the Svelte components.
