## Cleanup

Steps from the repository audit, in order. One reviewable checkpoint each.

- [ ] Remove dead and speculative code
    - [ ] Record-migration hook with no registered migration (`record-migration.ts`, `migrations/integration-records.ts`, `snapshot/library/migrate.ts`, `configureRecordMigrations`, `IntegrationDefinition.recordMigration`, their tests)
    - [ ] `Storage.read`, `isKnownAccount`, `sortedFeeds`, the `Collection` type
    - [ ] `FilterEntry.filter` (read only by a test; costs a page resolve per sidebar entry)
    - [ ] Decide whether snapshot versions 1–5 and legacy collection names stay readable; name the current version once
    - [ ] Redundant defaults after normalization (`?? 0`, `?? 30`, `?.` on normalized Bilibili status)
- [ ] Add tooling
    - [ ] ESLint with typescript-eslint, eslint-plugin-svelte and import rules (extensions, ordering, unused)
    - [ ] Replace the regex boundary test with lint or dependency-cruiser rules, and cover `integrations/bilibili` (api → data → app)
    - [ ] One preload for the Svelte module loader instead of the block repeated in seven tests
    - [ ] Path aliases through `package.json` `imports`; verify in the WXT build
    - [ ] `@types/wicg-file-system-access` in place of the hand-rolled picker and handle types
    - [ ] A single `mise run verify` task (check, test, format:check)
- [ ] Separate composite keys from platform IDs
    - [ ] One `identityKey` instead of `itemKey` / `feedKey` / `accountKey`
    - [ ] Branded key types; name parameters `key` versus `id` consistently
    - [ ] Make `RecordUpdates.item` / `feed` / `account` take the same kind of argument
- [ ] Bring ambient singletons into the composition root
    - [ ] Storage connection and migration config created in `createApp` and injected
    - [ ] Job registry injected instead of the global `jobs` map
    - [ ] Notification channel owned by the connection
    - [ ] Direct tests for the backup service loop and the library service
- [ ] Move type declarations next to their owners
    - [ ] Keep `src/data/models` as the shared record interfaces
    - [ ] Declare each factory's interface beside the factory (`ItemActions`, `FeedPreferences`, `CategoryControl`, `BackupActions`, `ExportControl`, `RestoreControl`, `MetadataControl`, `LibraryRegistry`)
    - [ ] Declare each view model beside its builder (`ItemCardViewModel`, `QueueViewModel`, `SidebarViewModel`, `DashboardController`, queue pages)
    - [ ] Keep a shared module only for types with several producers or consumers across a boundary (integration contract, `ItemView` / `FeedView`, control descriptors)
    - [ ] Restate the UI boundary as type-only imports from `app`, and update its check
- [ ] Typed states with one owner instead of flag combinations
    - [ ] Shared task state for controls (idle, running, failed, with a guarded run) in place of the repeated busy flag and error string; apply to backup, categories, feeds, items, export
    - [ ] Restore control: idle, preparing, previewing, restoring instead of `busy` + `preview` + `candidate`
    - [ ] Bilibili control: idle, loading, awaiting confirmation, failed instead of `busy` + `pending` + `pendingMode` + `error`
    - [ ] Backup: one owner for busy and error (today both the service status and the control hold them)
    - [ ] Category control: idle, editing, saving
- [ ] Inject typed objects instead of callback bags (`CardContext`, `HeaderContext`, the selection controller's arguments, `isBusy` / `setBusy` pairs, `createLibraryState`'s `changed` / `failed`)
- [ ] One level of logic per function: extract inner details into helpers
    - [ ] `normalizeDynamics`, `normalizeHistory` (row parsing versus page assembly)
    - [ ] Sidebar `entries` (one helper per group), `backupGroup`, the selection `controls` getter
    - [ ] `prepareRestore` (per-collection parsing versus cross-record checks)
    - [ ] `startBackups` run loop, `reconcileVideoStatus`, `createApp` header assembly
- [ ] Unify the Bilibili API boundary
    - [ ] Zod schemas for dynamics, creator uploads and account; one envelope and error-code helper
    - [ ] Shared field schemas and helpers: BVID, MID, image URL, Unix seconds, video URL
    - [ ] One optimistic-revision convention for account and feed-upload writes
    - [ ] Required `pageSize` with one default; remove the status casts in `updates/followings.ts`
- [ ] Split `refreshDynamics` into pure planning and advance functions plus a fetch loop; share one account-stability guard across history, dynamics and followings
- [ ] Simplify Bilibili load control: one exclusion mechanism per scope, and separate methods instead of `load(mode)`
- [ ] Describe the four collections once (store name, key, schema) and derive the enumerations from it, as far as the types stay readable
- [ ] Gather domain constants: priority range, item-state labels and icons, durations, backup subfolder name, integration ID
- [ ] Presentation tidy-up
    - [ ] `action()` takes an options object
    - [ ] Merge the four feed-membership filter modules; move pure filters and queries out of `services/`
    - [ ] Queue pages as a tagged union instead of comparing constructed ID strings

## Backlog

- [ ] Investigate YouTube and Nebula integrations separately.
- [ ] Investigate richer feed types and additional video formats.
- [ ] Investigate two-way history, feed, and playlist synchronization.
- [ ] Investigate video player with bullet comment support
    - [ ] treating YouTube comments with a timestamp as bullet comments
