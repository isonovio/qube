# Qube — AI context

## Backup/export/restore verification complete (2026-11-21)

The user confirmed all implemented behaviors are verified, including the backup/export/restore sequence. Removed the completed verification checkpoints from TODO.md; only Backlog remains. Earlier pending-verification notes are historical and superseded by this confirmation.

The user noticed an apparently extracted JSON file. Inspection confirms decodeSnapshot decompresses gzip into an in-memory string and parses it; neither file restore nor folder replay writes an extracted JSON file. Folder recovery resumes automatic backup after connecting, which writes compressed .json.gz files under a fresh chain. No source change or file deletion was made for this observation; the origin of the reported plain JSON file is not established.

## Backup disconnect and folder browsing (2026-11-21)

- The user verified the deleted-folder fix; removed its verification checkpoint. Folder recovery remains pending until the user tests it.
- Added Disconnect and Open backup folder to the connected Backup control group. Disconnect deletes only the saved active connection state, under the same backup lock as writes and folder changes. It waits for an in-flight save before deleting state, so that save cannot reattach the folder. Existing filesystem contents are untouched. Local status clears immediately, Recover becomes available, and background runs clear stale errors when they find no connection.
- The user explicitly chose a native file dialog as the Open backup folder behavior. Browser file handles do not provide a Finder-reveal action. data/filesystem/browse.ts opens showOpenFilePicker with startIn set to the existing Qube backups subfolder, ignores its returned handles, and treats cancellation as normal. It does not create a missing folder, read selected files, change the connection, or initiate restore. No new extension permissions.
- The generic browser helper is separate from the backup subfolder convention in services/backup/directory.ts. Public BackupActions exposes the new methods; header presentation renders ordinary shared actions and explains native-dialog behavior in the button title.
- All 270 tests and type checking pass, including lock ordering around disconnect, idempotent connection removal, existing-subfolder browsing, cancellation, and missing-directory errors. Formatting and production build are checked. Browser verification remains in TODO.md.

## Deleted backup destination recovery (2026-11-21)

- A deleted saved handle could make isSameEntry throw during explicit folder selection. Reselecting a surviving parent also retained its old checkpoint even if the Qube backups subfolder or checkpoint file was deleted. Reconnect previously only requested permission and retried the same broken chain.
- `app/services/backup/selection.ts` validates the newly selected destination before saving connection state. An intact same-folder checkpoint preserves the chain. NotFoundError from comparing the old handle or reading its checkpoint causes explicit selection to create a new chain with no checkpoint. Other validation/permission/corruption failures propagate without replacing persisted connection state. Files are not deleted.
- Reconnect now reruns this same selection validation after obtaining permission. A surviving parent with missing backup files can start a fresh full snapshot; a deleted parent requires Change folder. Automatic background failures never reset the chain silently.
- Shared error formatting explains missing folder/file errors and directs the user to Change folder. The service's existing retry schedule and queue invalidation are retained; folder selection remains under the backup lock.
- All 268 tests and type checking pass, including deleted handles, missing checkpoints, intact chain reuse, invalid destination, denied permission and corrupt checkpoint rejection. Formatting and production build are checked; Brave behavior verification is in TODO.md.

## Backup-folder recovery — checkpoint 6 (2026-11-21)

- The user verified an export–restore roundtrip. Removed single-file restore verification from TODO.md.
- Backup displays Recover beside Choose folder when no backup directory is configured. Select the original parent folder containing Qube backups. Recovery opens that subfolder without create:true; preparation never creates directories, writes backup files or connects the folder.
- Backup flows/replay groups recognized filenames into chains, validates each chain head, selects the newest head by payload time, then reads backward to its latest full snapshot. It replays all subsequent contiguous increments using the shared arithmetic and constructs a complete snapshot in memory. Old prefixes before the selected snapshot are unnecessary; unrelated filenames are ignored. Corruption, missing required increments, filename/payload mismatches, unsupported record formats or ambiguous tied latest timestamps fail rather than silently rolling back to an older chain. An unreadable chain head also blocks selection because its date cannot safely be compared.
- Shared RestoreControl now takes a source-selection callback; file restore and folder recovery reuse its preview, confirmation, cancellation, errors and reload behavior. restorePreviewControls shares the rendering descriptors. Source names replace the file-only preview field. File selection remains in the standalone restore service, independent of backup.
- Backup recovery uses the same qube:backup Web Lock as writes, pruning and folder changes. It checks persisted disconnected state during preparation and again after confirmation. Before replacement it rereads/replays the folder and rejects changed preview contents. Only after atomic restore succeeds does it save the selected directory with a new random chain ID, null checkpoint and null lastSavedAt. Reload then starts a full snapshot for the new chain; existing files are never deleted or rewritten by recovery.
- Library restore and backup connection state are in separate databases. If the latter fails after a committed restore, the control explicitly alerts that the library was restored but connection failed, then reloads. Choose folder can finish connection afterward; the failed connection is not reported as a rolled-back restore.
- All 265 tests pass, including snapshot/increment/deletion replay, newest-chain/latest-snapshot selection, obsolete-prefix exclusion, gaps/corruption, changed previews, restore failures and connection failure after restore. Type checking, formatting and production build are checked. Real-browser recovery remains in TODO.md. Open folder is still a separate pending step.

## Single-file restore — checkpoint 5 (2026-11-21)

- The user verified standalone export; its verification item has been removed from TODO.md.
- Snapshot now offers Restore snapshot. The generic filesystem file picker uses a transient native file input, cleans it up on selection/cancellation, and returns a File or null. It does not interpret snapshots or request a backup-folder connection.
- `app/services/restore/snapshot.ts` decodes and validates the selected compressed file, then returns preview counts/date and a restore capability holding the decoded snapshot privately. Preview performs no persistence writes; restore revalidates and invokes the shared atomic replacement path with the captured storage session.
- The independent RestoreControl owns selection/validation/apply state and jobs. Header presentation displays filename, date and item/feed/account/category counts, with Replace library and Cancel actions. Replace library requires explicit native confirmation explaining whole-library replacement rather than merging. Picking another file clears the previous candidate; cancellation and failures do not write. Commit failures retain the candidate for retry.
- On successful commit, composition reloads the dashboard to initialize fresh storage/library/integration sessions. Other open dashboards are write-fenced by checkpoint 3 and the confirmation tells the user to reload them. Automatic backup configuration remains untouched; normal replacement notification invalidates its queue as previously implemented. Folder recovery and connecting a new chain remain checkpoint 6.
- All 261 tests and type checking pass, including export-to-restore roundtrip, preview without writes, malformed input, cancellation/confirmation, failure retry and reload only after commit. Formatting and production build are checked. Real-browser restore behavior is pending in TODO.md; no actual user library was restored by these tests.

## Standalone snapshot export — checkpoint 4 (2026-11-21)

- The Snapshot header group exposes Export snapshot through an independent ExportControl. The control owns busy/error/message state and a visible export job, guards duplicate requests, supports retry, and suppresses downloads after disposal. No UI component contains export logic.
- `app/services/export/snapshot.ts` reads one consistent storage snapshot, creates a standalone sequence-1 snapshot with a fresh chain ID, and encodes it using the existing compressed JSON/checksum format and filename convention. It includes every persisted aggregate and extension, not just filtered queue items. It never reads/writes backup connection state, checkpoints or folder files and never mutates the library.
- `data/filesystem/download.ts` owns the browser download link and temporary object URL. The link is removed immediately and the URL released after allowing the browser to consume it. UI reports only that the download started, since browser save completion/cancellation is outside this helper's visibility. No new extension permission is required.
- Composition supplies the export preparation operation and disposes the control with the dashboard. The shared Snapshot control group can host the separate restore control in checkpoint 5; automatic Backup remains independent.
- All 258 tests and type checking pass. Coverage includes decoding exported files, restore preparation compatibility, all four collections and source extensions, read-only behavior, fresh chains, empty exports, errors/retries, duplicate clicks and disposal during preparation. Formatting and production build are checked. Brave download behavior is pending in TODO.md.

## Atomic replacement — checkpoint 3 (2026-11-21)

- `data/snapshot/library/apply.ts` revalidates a complete snapshot immediately before passing its detached records to Storage.replace. Preparation/application remain independent of app services and concrete IndexedDB.
- `data/storage/indexeddb/replacement.ts` clears/repopulates all four aggregate stores and advances local revision and generation in one transaction. It publishes one ordinary committed delta with replacement:true only after commit; deletions include records absent from the replacement. Failed operations roll back records and metadata and emit nothing. Imported snapshots never dictate local revision/generation.
- Each createStorage session captures the persisted generation when constructed. Every write/replace checks it inside its transaction before invoking caller code. A successful replacement makes all existing sessions (including the initiating session) read-only; a new session after dashboard reload can write. Notifications are not required for this protection. createLibrary pins its initialized storage session so a connection-provider change cannot accidentally authorize an old job against a new generation.
- Generation uses the existing numeric metadata store, defaulting to zero when absent. No IndexedDB version bump or migration is needed. Existing library-state handling applies the replacement delta; notification validation preserves its marker. Revision-gap/visibility recovery still reloads a consistent snapshot when messages are missed.
- BackupQueue invalidates on replacement, ignores acknowledgments from its earlier generation, and requires the next backup to capture a full snapshot. Existing backup files remain valid historical states. Restore UI lifecycle/reload and folder reconnection/new-chain orchestration remain checkpoints 5 and 6.
- All 254 tests pass, covering exact replacement across collections, post-commit subscriber isolation, rollback, simultaneous restores, old sessions with no notifications, storage-provider changes during jobs, backup invalidation, and revalidation before restore. Type checking, formatting and production build are checked. No restore UI yet; no real user data was changed.

## Schema/model consolidation before checkpoint 3 (2026-11-21)

- Core identity, item/feed/account status and metadata, categories, and snapshot record/envelope types now derive from colocated Zod Mini schemas. Generic AppItemRecord/AppFeedRecord/AppAccountRecord still parameterize metadata/status while taking identity from the aggregate schema. Behavioral contracts and derived views remain explicit.
- Bilibili model modules own schemas for video metadata, parts, playback, creators, upload/history cursors and account loading state. Restore validation imports these rather than maintaining duplicate shapes. Persisted account/feed loading fields remain optional; normalized status types derive their required fields from the same definitions. No persisted format, defaults or migration changed.
- Removed data/library/record-schema.ts, integrations/bilibili/data/snapshot/schema.ts and data/snapshot/format/schema.ts. Notifications and restore share model schemas; snapshot format validation imports the model-owned envelope schema. API response types already inferred from schemas remain unchanged.
- Loose object schemas preserve extension fields. Core model dependencies remain within models, and Bilibili models depend only on their own models and core models. Recorded this schema/type ownership preference in the shared TypeScript specifications.
- All 249 tests and type checking pass. Checkpoint 3 remains the next implementation step; this checkpoint introduces no replacement writes or UI changes.

## Snapshot restore preparation — checkpoint 2 (2026-11-21)

- `data/snapshot/library/prepare.ts` validates a complete current-format snapshot and returns detached aggregate collections plus creation time and item/feed/account/category counts. Preparation has no storage access or mutation. Local library revision is not restored from a file; atomic replacement and generation fencing belong to checkpoint 3.
- Checks include the existing envelope/checksum/duplicate validation, version 6, current aggregate collections, matching record keys/identities, supported integrations, feed priorities and category references. Increments must first be replayed into a complete snapshot; old envelope versions remain readable by the format layer but are not accepted for replacement restore. No legacy migrations were added.
- Shared core record schemas now live in `data/library/record-schema.ts`; storage notifications reuse them without changing their validation behavior. `IntegrationDefinition.snapshotValidator` supplies an integration-owned validator through the snapshot library contract. The core never imports Bilibili validation.
- Bilibili validates persisted metadata, playback, feed/account cursors and creator/following references. Fresh accounts and feeds can omit source-specific loading state; preparation does not insert defaults. Historical playback may reference removed or unavailable parts. Source extension fields and manual status remain intact.
- All 249 tests pass, including detached results, mixed integration dispatch, tampering, unsupported collections/versions, invalid identities/status/cursors and broken references. Type checking and production build are checked for this checkpoint. No UI, database or persisted file-format changes.
- Added a separate TODO step for an Open folder button in the Backup ControlGroup, as requested. Implement it with the backup-folder controls; no folder-opening behavior is introduced in checkpoint 2.

## Snapshot export/restore architecture — checkpoint 1 (2026-11-21)

The user approved seven separate checkpoints for export, replacement restore and backup-folder recovery. Export/restore and automatic backup are independent application services using shared operations: capture a library snapshot, create/replay increments, and restore a snapshot. No additive reconciliation or merging. Folder recovery should read a chain, prepare/confirm/restore through the shared path, then connect the folder and start a new chain while preserving old files. File export/restore uses user download/upload; recovery does not round-trip through a downloaded file.

Checkpoint 1 is implemented, preserving existing automatic-backup behavior:

- `src/data/snapshot/models`: SnapshotRecord, SnapshotFile/Payload, SnapshotHead and SnapshotResult. `arithmetic`: createSnapshot, createIncrement and replayChain operate solely on supplied values, hashes and chain metadata; they have no library, app, filesystem or browser dependencies. Daily rollover and filename/checkpoint construction stay in automatic-backup planning.
- `src/data/snapshot/format`: encoding/decoding, checksum/canonical serialization, validation/schema and filename format. Renamed shared BackupRecord/File/Payload and encode/decode/validate symbols to snapshot names. Serialized format remains qube-backup version 6; filenames and checksums remain compatible.
- `src/data/snapshot/library`: snapshotRecords/deltaRecords adapt library collections/commits; captureSnapshot reads one consistent persistence snapshot; migrateSnapshot adapts already-verified/replayed records using registered library migration contracts. Pure replay no longer depends on RecordMigration. Restore preparation/application arrive in subsequent checkpoints.
- `src/data/filesystem`: DirectoryHandle, DirectoryFiles and byte-level folder access/picker helpers. The picker takes its ID from its caller. Generic directoryFiles works directly on its supplied directory; it does not create a backup-specific subfolder or interpret contents.
- `src/app/services/backup`: automatic-backup scheduling, queue, worker, planning, write/update/prune flows, checkpoint/state types and IndexedDB connection state. directory.ts owns permission checks and the established Qube backups subfolder. These service details no longer live in data/backup; no compatibility re-export modules remain. The existing qube-backup IndexedDB database, settings store, active entry, folder handle and checkpoints are unchanged.
- Tests moved with their modules. Updated architectural boundary checks enforce arithmetic/library/filesystem separation. Added cross-day arithmetic and backup-subfolder policy coverage. All 242 tests, type checking, formatting and production build pass. No database or backup-file migration is required. Browser behavior verification remains in TODO.md.

Next: checkpoint 2, restore preparation/validation and preview, with no database replacement yet. Subsequent checkpoints are recorded in TODO.md.

## Simplification verification and follow-up audit (2026-11-21)

The user confirmed behavior after the five-step simplification sequence. Removed its browser-verification checkpoints from TODO.md; remaining planned work is manual export/restore and the existing backlog. Earlier pending-verification notes below are historical and superseded by this confirmation.

The user also confirmed behavior for all three follow-up simplifications: centralized feed-status adaptation, direct followed-feed conversion, and injected category controls. Their verification checkpoints have been removed from TODO.md.

Follow-up suggestions (the user subsequently authorized and implemented items 1–3):

- Implemented Bilibili feed-status adaptation: normalizeFeedStatus in data/models/feed.ts now owns the uploads cast/default used by savedFeed, applyFeedVideos and the provider. It preserves existing preferences, cursors and extensions, supplies independent defaults for missing uploads, and does not mutate the source. Transactional reads, revision/pagination checks and integration checks remain with their callers. No persisted-shape change or migration. All 239 tests, type checking and production build pass; focused coverage checks defaults, source immutability and extension retention.
- Implemented the followed-feed API conversion boundary: endpoints/followings returns FollowingsResponse inferred from its schema; adapters/followings/page converts source fields directly into BilibiliCreator records. Removed Following/FollowingPage and creator conversion from loadFollowings. Pagination, duplicate detection, total consistency, cancellation, account checks and atomic persistence stay in the workflow. Conversion retains duplicate rows for rejection and preserves thumbnail normalization. No persisted-shape change or migration. All 240 tests, type checking and production build pass.
- Implemented category-control injection: CategoryControl lives in app/contracts/category-control.ts. App composition creates separate queue/sidebar controls and injects them into presentation. Queue keeps its feeds.savingCategory guard; sidebar retains its independent editor. Presentation imports only the contract and no longer receives LibraryWriter/library.data or constructs category controls. Existing header/sidebar tests assert actions reach the supplied editor state. All 240 tests, type checking and production build pass; no persistence or UI interaction changes.
- feed.ts mixes access-level metadata writes with LibraryWriter-level preference updates. Clarify this small boundary when next editing feed writes; preserve freshness/onlyMissing no-op behavior rather than forcing every helper through an extra generic abstraction.

Prioritize concrete duplication and dependency cleanup; avoid another broad refactor or mechanically converting every parser/wrapper. Existing pagination, reconciliation, transaction and backup state machines encode meaningful policy.

## Category hover controls (2026-11-21)

Restored hover/focus Rename and Remove actions in the shared Action/SecondaryActions renderer, replacing the ellipsis popover and deleting its positioning/listener state. Actions float beneath their category outside normal layout, without reserving space; tapping/focusing the category also reveals them. Category deletion confirmation remains in the existing control. The user verified the floating hover behavior. The user verified successful video-details loading after step 4; broader verification remains listed in TODO.md.

## Approved simplification sequence (2026-11-21)

1. Aggregate writes: use whole previous/next records; remove itemMetadata, ItemUpdate/VideoRecordUpdate and split-record save helpers; Bilibili batches explicitly update creators within the same transaction. Preserve history's only-missing creator policy and full-metadata freshness guards.
2. Feed boundary: pass identity into integration controls, query the source library, and keep FeedView an output instead of a hidden transport for integration status.
3. Playback view: compute one integration-neutral derived playback projection, retaining separate persisted metadata/status and unknown/incomplete-inventory semantics.
4. API inputs and schema pilot: remove redundant transient identity/status fields and compare schema validation on one endpoint before choosing/expanding the dependency.
5. Complete validation and writer consistency: extend successful validation patterns at external boundaries, delete obsolete intermediates, and move remaining core action callers to LibraryWriter.

The user approved and requested all five checkpoints in sequence. Implementation is complete; pending browser verification remains in TODO.md.

Step 1 is implemented: RecordUpdates.item is the single aggregate item-write primitive. Removed core saveItem/saveItemWithAccess/itemMetadata, ItemUpdate, and Bilibili VideoRecordUpdate. reconcileVideoSnapshot now accepts AppItemRecord | null and returns BilibiliVideoRecord, retains aggregate extensions, and rejects mismatched previous identities. Bilibili writeVideoSnapshot updates the item and explicitly refreshes its deduplicated creators through the shared core feedMetadata helper, using the reconciled observation timestamp. Full details, dynamics and feed uploads share that batch helper; history retains its existing only-missing creator behavior. No persisted shape/version change. All 227 tests pass, type checking reports zero errors/warnings, formatting and production build pass. Added coverage for aggregate input/output, identity checks, and creator-write failure rolling back item/feed/revision together. Browser verification remains in TODO.md.

Step 2 is implemented: IntegrationRuntime.openFeed/feedControls accept FeedIdentity, not FeedView. Core's active-feed observer and queue header pass identities only. Bilibili runtime reads its current source record through savedFeed(library, key); feedVideoGroups accepts typed BilibiliUpStatus without casts. Feed controls retain identity and read the current creator name for job labels, avoiding reconstruction of BilibiliCreator from UI fields. Missing/unfollowed feeds cannot offer available load actions; foreign feed identities clear Bilibili's active selection. Registry owns construction of the common FeedView, while each LibraryProvider supplies only feedLoadState for feeds. The view includes explicit identity/metadata fields and followed/priority/category/itemsLoadState only; upload cursors, metadataFetchedAt, and arbitrary source extensions do not leak into it. Core feed query generic constraints now require only fields each query consumes, allowing both stored records and narrow views. No persisted records, schema versions or backup formats changed. All 228 tests and type checking pass, including identity-only header calls, narrow projections, and source-cursor changes with a stale projected view. Browser verification remains in TODO.md.

Step 3 is implemented: ItemView exposes one derived PlaybackView with ordered segments, watched seconds and nullable whole-item duration. Bilibili resolves source evidence, active-part order, completion and stale/incomplete data once. Removed metadata.parts(), status.parts(), duration(), the local VideoProgress types, and core playbackParts split/join/recalculation. Core playback-model only formats text and weights segments; formatDuration lives under presentation/format. Persisted metadata/status remain separate and unchanged; no migration or backup-format change. All 229 tests and type checking pass, including unknown-duration completion and incomplete whole-item totals. Browser verification remains in TODO.md. Step 4 follows below.

## Simplification step 4 — fetched inputs and schema pilot (2026-11-21)

Implemented the approved checkpoint without changing persisted records, schema versions or backup formats:

- VideoSnapshot now has one source identity, bvid. Composite video keys are derived when querying/writing and when comparing persisted feed cursors; existing seenIds/headIds remain composite keys. Dynamics deduplicates by bvid. Removed id/type duplication from adapters and fixtures.
- HistoryVideoUpdate carries PlaybackUpdate (CID-keyed PlaybackEvidence plus unattributed evidence), not a fabricated BilibiliVideoStatus. Reconciliation owns initialization and accumulation of completedAt/reportedCompletedAt/knownPartIds and preserves current user choices. Metadata-only refresh passes empty evidence. History still marks evidence completionVerified:false, so reported completion does not newly promote manual state.
- Removed upFeed pass-through conversion. bilibiliUp checks construction inputs; snapshot reconciliation and followed-feed batch validation retain their boundary checks. Core accepts creator records directly.
- The video-details endpoint pilots Zod Mini 4.6.7. api/schemas/video.ts defines consumed source fields and infers VideoDetails; endpoints/video.ts handles response codes, requested identity, collaboration completeness and part-count/CID/position consistency. adapters/video/convert.ts performs one source-to-snapshot conversion, URL/time normalization, creator deduplication and part ordering. Removed the intermediary Creator/VideoPart/VideoMetadata DTOs. Unknown response keys are stripped only here; backup parsing is untouched. Optional malformed duration/date/image fields retain null fallback behavior; required fields reject the whole response. History's row-skipping policy and followed-feed atomic rejection remain unchanged.
- Bundle comparison (production JS, summed across files): baseline 203,999 bytes / 67,346 gzip; regular Zod candidate 287,656 / 91,510; final Mini candidate approximately 224 KB / 74 KB. Mini keeps the schema-inferred types and readable field declarations at approximately +20 KB raw / +6.7 KB gzip, versus regular Zod's +84 KB / +24 KB. Chose Mini for this pilot; further selective expansion is recorded in step 5 below. Official reference: https://zod.dev/packages/mini and https://zod.dev/api.
- All 232 tests pass, type checking has zero errors/warnings, and production build passes. Coverage includes required-field rejection, optional-field fallback, identity consistency, complete inventories, conversion purity/deduplication, source-evidence merging, transaction rollback and unchanged cursor representation. Live browser verification remains in TODO.md. Step 5 follows below.

## Simplification step 5 — boundary validation and one writer path (2026-11-21)

- Core item, feed-preference and category actions now accept LibraryWriter. Their control factories receive the writer explicitly; composition and presentation constructors supply library.data. Core mutation controls no longer import libraryStorage or open storage. Low-level Storage remains for persistence, initialization/recovery, notifications and backup services.
- RecordUpdates now supplies transactional feeds/categories reads and an identity-protected category reconcile method (null deletes). Category name uniqueness, existence checks and removal/unassignment remain atomic. Item bulk updates deduplicate IDs and roll back as one transaction; source record/status extensions are retained. The access-level saveFeedMetadata helper remains the implementation detail used by RecordUpdates.feedMetadata.
- Zod Mini schemas now validate followed-feed lists, history rows/cursors, backup-file structure and cross-tab commits. Followings reject any invalid row; history classifies unsupported rows before validating archive fields and skips malformed archive rows while retaining valid rows with unknown optional fields. Removed unused HistoryRecord.progress/publishedAt and normalizeProgress; source positions/durations remain available for reconciliation and derived playback.
- Backup validation keeps the original payload and record extensions, verifies its checksum and chain-kind rules, and separately rejects duplicate keys. Schema parsing never replaces the checksummed payload. Cross-tab schemas validate common record fields and retain integration-specific metadata/status and aggregate extensions via loose objects; malformed messages are ignored and revision recovery remains available.
- Left remaining endpoint interpretation/pagination checks explicit where a schema would not simplify the policy. No blanket schema conversion, new synchronization framework, persisted-model migration or backup-version change.
- Validation: all 238 tests pass, type checking has zero errors/warnings, formatting and production build pass. Added coverage for category identity rollback, core writes reaching library/commit subscribers only after success, backup extension/checksum preservation, malformed backup/cross-tab structures and history row-skipping. Existing concurrency, creator preference, partial history, replay and transaction tests pass. Production extension total is about 242.5 KB. Browser verification is in TODO.md.

## Core/integration interface audit (2026-11-21; proposed, not implemented)

The user verified the library-owned update refactor. Its browser checkpoint is removed. This audit changes documentation only; the proposals below are not yet approved implementation steps.

Main finding: the layers have useful purposes, but successive refactors retained overlapping representations and write routes. Simplify contracts before introducing more abstractions. Keep core responsible for in-memory queries, authoritative transactional reads, identity protection, atomic writes, commit propagation, shared controls/rendering and generic job mechanics. Integrations own API interpretation, fetch loops, source freshness/completeness, playback evidence and revision/cursor reconciliation.

1. Highest priority: use aggregate record-in/record-out reconciliation consistently. updates/records.ts already has item(previous -> record), but itemMetadata still delegates to saveItemWithAccess, splits previous into metadata/status, and expects ItemUpdate = record plus feeds/fetchedAt. Bilibili snapshot reconciliation rebuilds the aggregate, produces VideoRecordUpdate (duplicating ItemUpdate), then core strips the extras again. Move creator-refresh sequencing into the Bilibili batch while keeping shared feed-metadata freshness as a core helper. Remove the old split-record path and transport wrappers rather than adding another generic change-set framework. Preserve history's different creator policy, stale detail protection, and atomic cursor commits.
2. Feed presentation must be one-way. projectFeed spreads integration status into FeedView; feedVideoGroups casts it back to BilibiliUpStatus to read uploads. Pass feed identity to integration actions/control construction and query source records from Library; core view fields must not act as hidden persistence data. Avoid reconstructing a creator with bilibiliUp from a FeedView merely to retain ID/name. Keep shared fields in core; integrations supply the extra derived load state. This permits a genuinely narrow FeedView without accidental loss of controls.
3. Simplify transient input shapes. VideoSnapshot repeats identity as id/type/bvid; retain one source identity and derive keys at storage boundaries. API adapters manufacture a whole BilibiliVideoStatus for history with placeholder state and knownPartIds; use fetched playback evidence as input, with persisted status created/merged by reconciliation. Keep source observations distinct from persisted records—partial history is not complete metadata. upFeed validates then returns an already-compatible creator; put meaningful validation at construction/boundary and remove pass-through conversions. No persisted-shape migration is inherently required for these changes.
4. Playback projection currently computes VideoProgress, splits segments into metadata.parts/status.parts arrays, then core joins them by index and recomputes progress/totals. Prefer one integration-neutral derived playback projection consumed by shared formatting/rendering. Metadata and status remain separate in persistence; a combined derived view is not a second source of truth. Preserve incomplete-inventory/unknown-total and unattributed/stale evidence semantics; keep CID evidence interpretation inside Bilibili and formatting/weighting in core.
5. API endpoints normalize raw fields into intermediary DTOs (e.g. VideoMetadata identifier/page), then adapters rename into domain observations (bvid/cid/position). Define schemas for consumed raw fields, infer their TS types, and perform one deliberate raw-to-domain conversion. Keep semantic conversions/deduplication and pagination validation visible. History deliberately skips unsupported/malformed rows, while an incomplete followed-feed list must reject atomically; a schema migration must retain these differences.
6. Finish consistency in core updates: integration/approval paths use LibraryWriter while item-state/feed/category actions still take Storage. Both share the same storage transaction mechanism, but two application-facing conventions add tracing cost. Migrate callers to a single writer contract without removing the lower-level storage interface needed by persistence/backup. Keep pure projection and stateful runtime separation; do not add a sync framework, DI framework, ORM or generic retry system. Small semantic wrappers are not automatically waste, but pass-through modules/types should be removed when their caller adds no policy.

Validation-library assessment: official Zod docs support schema-inferred types and safeParse, plus loose objects for retaining unknown keys; Zod Mini is the tree-shakable functional variant. Valibot offers modular functional schemas, safeParse and looseObject. Prefer a Zod pilot for readability; measure actual build changes before selecting regular Zod versus alternatives. Use schemas at API, backup-file and cross-tab-message boundaries, not on every trusted intermediate object. Preserve unknown integration fields in backups; checksum the original payload before transforming/stripping anything. Schemas replace structural checks, not checksum/chain verification, account switching, pagination consistency or stale-write guards. Existing idb/hash/virtualizer packages already cover their respective responsibilities; additional queue/state-management libraries are not justified by the inspected code.

Suggested checkpoints: (1) aggregate write contract and removal of obsolete wrappers; (2) feed boundary and shared derived playback contract; (3) transient input shapes plus one endpoint schema pilot; (4) extend validation and remove unused DTO fields/modules where the pilot demonstrates a reduction. Preserve validated business behavior and use existing tests as the baseline. No production code or dependencies changed during this audit.

## Library-owned updates (2026-11-21)

- Integrations receive the core Library through IntegrationDefinition.create(library). library.ts exposes readiness, synchronous item/feed/account queries on the existing in-memory collections, and update(callback). state.ts creates LibraryState via createLibraryState and handles initialization, committed deltas and recovery; the dashboard and integration share the same state.
- updates/records.ts owns the atomic read/reconcile/write operation. RecordUpdates supplies current persisted records to integration callbacks, validates identity, writes records and delegates existing metadata/creator freshness rules. All batch records and cursor changes share one transaction. Existing storage notifications update library/UI and backup after commit, without a per-page reload.
- Bilibili keeps API selection, pagination, cancellation, retries and revision/cursor validation. Its data/queries adapt core in-memory queries; data/updates submit reconciliation callbacks through LibraryWriter. The old data/access interfaces and data/access/storage forwarding implementations are removed. Account approval and visible-item metadata use the same library capability; no Bilibili module opens library storage. Local refresh scheduling remains in data/storage/refresh-state.ts.
- Removed the obsolete writeAccountUpdates helper; known-account and revision checks occur inside Bilibili account reconciliation. Core saveItem and approveAccount accept LibraryWriter. Metadata jobs wait for library readiness and read current in-memory items before fetching; transactional reconciliation still protects intervening user edits.
- No persisted shapes, schema versions, backup formats or API endpoints changed. Tests cover in-memory reads without storage queries, initialized reads without repeated snapshots, stale-library/current-storage races, batch rollback without notifications, metadata/creator preservation and cursor atomicity. Validation: all 224 tests, type checking (zero errors/warnings), formatting, and production build pass. Browser verification of this refactor is pending in TODO.md.

## Behavior verification complete (2026-11-21)

The user confirmed all previously implemented behaviors are verified, including the core/UI and Bilibili refactors, storage upgrades, backup flow, filters, playback/status presentation, and refresh workflows. All corresponding verification checkpoints have been removed from TODO.md. Earlier pending-verification notes below are historical and superseded by this confirmation. The six-step Bilibili refactor is complete; remaining work is manual export/restore and the explicit backlog.

## Current architecture (2026-11-15 refactor)

This map supersedes older paths in the historical notes below.

- `src/data/models/`: persisted-state contracts only.
- `src/data/library/`: record collections, committed-delta application, snapshot recovery, synchronous in-memory queries, transactional updates, and the access/transaction/committed-update contracts consumed by those operations. Dependencies point storage → library → models. `state.ts` subscribes before reading a consistent snapshot and buffers concurrent commits; consecutive deltas update collections without rereading storage. Unchanged records keep their references. Query modules accept readonly collection inputs, never access persistence, and return matching records or new sorted/filtered arrays without mutating the library. Transaction-scoped reads remain inside updates; snapshots are reserved for initialization/recovery and explicit reloads.
- `src/data/storage/`: write tracking against library-owned contracts; `indexeddb/schema.ts` owns current database types, version and store names; `create.ts` creates a fresh schema; `open.ts` handles opening and connection upgrade errors; `access.ts` implements transaction-scoped accesses; `transaction.ts` awaits commit or aborts failures; `storage.ts` assembles the storage factory. `migrations/integration-records.ts` retains the generic registered-record migration runner, with integration-neutral tests. Completed historical schema and Bilibili record transformations are removed. Fresh databases and already-upgraded version-13 databases are supported; older versions are rejected without mutation. Database version 13 retains the version-12 removal of the unused itemFeeds store and itemRecords.publishedAt index; historical migrations retain legacy structures only until the final cleanup step. Runtime relationship types, accesses, and writes are removed; item creator metadata remains the source for feed membership. A transaction publishes its final records/deletions only after commit; rollback publishes nothing. A single persisted revision counter orders commits and accompanies atomic snapshots. There is no persistent journal.
- `src/data/backup/`: `models/` owns record/file/checkpoint/planning contracts; `format/` owns canonical checksums, validation, JSON+gzip codec and filenames; `planning/` owns explicit snapshot and delta preparation. `worker/` implements `BackupPlanner` using the same pure `planning/prepare.ts` dispatcher used by tests. `flows/update.ts` chooses snapshot/increment, validates the previous file before capture/planning, and passes a prepared plan to `flows/write.ts`; writing verifies output before saving the checkpoint, then the update flow acknowledges queued deltas. `flows/prune.ts` validates retained and deletion files before removing anything. `capture.ts`, `queue.ts`, and `replay.ts` remain focused modules. Browser directory-handle backup state lives in `filesystem/state.ts`; `indexeddb/state.ts` persists it. The existing IndexedDB store name `settings` is retained for compatibility. There is no full-library diff fallback, optional planner, or forceSnapshot flag. Pending commits stay in memory without a journal; startup, daily rotation, unrecognized checkpoints or missing notifications use snapshots. Shared checkpoint revisions avoid redundant snapshots across dashboards. New backup payloads use version 6; gzip encoding and versions 1–6 reading compatibility are preserved. Canonical hashing first normalizes with JSON.stringify/parse, then sorts object keys recursively: undefined/sparse array elements, dates, boxed values, toJSON and nonfinite numbers match the encoded JSON. Values without a root JSON representation, BigInt and cycles fail rather than producing misleading hashes. Existing valid JSON checksums remain unchanged; tests cover fixed checksum compatibility and snapshot/increment compressed round trips. Data has no application, UI, or concrete integration dependencies.
- `src/app/services/`: reactive library projections, storage connection lifecycle/notifications, backup scheduling/locking/status, metadata scheduling and active jobs. Job controls use an idle/running/disposed phase, a canStop capability and a stopRequested flag. shouldStop() includes disposal; finish preserves cancellation for completion reporting, a new start resets it, and disposal is terminal. BroadcastChannel carries committed deltas to other dashboards; a lightweight revision check on visibility and every minute recovers missing notifications. The Svelte library service projects cached records through integration providers, reusing unchanged projections. Providers expose projectItem(record) and feedLoadState(record); the registry constructs the shared FeedView through projectFeed(record). LibraryView exposes readonly collection arrays; read-only queries and category/sidebar consumers accept readonly inputs without defensive array copies. Network requests finish before write transactions. `services/library/filters/` holds ItemFilter implementations for followed feeds, individual feeds, priorities, categories, title substrings, status and selected IDs. `services/library/queries/` applies filters without sorting, sorts explicitly, groups feeds and computes unwatched counts; shared feed ordering is platform, name, then identity.
- `src/app/controls/`: item state, feed preferences/activation, metadata loading, category, backup, and opening the dashboard. Composition creates the library service and individual controls directly; the former forwarding library control is removed. Actions write through data operations; UI refresh follows storage notifications. Obsolete category and integration ControlContext.changed callbacks are removed. Metadata control owns queued loading and job reporting; the active-feed control observes queue selection and routes it to matching integration runtimes.
- `src/app/contracts/`: explicit LibraryView, ItemActions (updateState/updateStateMany), FeedPreferences, MetadataControl and BackupActions boundaries replace presentation dependencies on concrete factory return types. Exported service/control and stateful presentation factories declare their public return types; named contracts replace factory-derived types at consumer boundaries. Integration definitions stay in composition; presenters receive only runtime capabilities. Reactive presentation interfaces for dashboard, header controls, sidebar filters, queue, categories, and cards. Finite rendering variants use tagged unions; extensible behavior uses interfaces.
- `src/app/presentation/`: builds those contracts, owns selection/search/filter policies, formats display values, and assembles action callbacks. Matching uses the narrow `contracts/item-filter.ts` interface. Queue-page factories under `presentation/queue/pages/` pair predicates with header context and resolve/fallback behavior; `contracts/queue-page.ts` contains those separate page contracts. Sidebar contracts expose one entries array of filter-or-group variants: All is an ordinary entry and categories are an ordinary group, with secondary actions on ActionControl and group controls for editing. Counts are optional presentation values. Display choices live in `presentation/filters/choices.ts`. The queue applies scope and search, computes status counts, then applies status and sorts; selection applies only to bulk-action targets, never hides unselected cards. `presentation/queue/header/model.ts` assembles an ordered list of title/control-group sections; priority, search, status and member builders are separate modules. Category presentation uses ordinary actions and editor groups from `presentation/categories/controls.ts`, with no category-specific rendering contract. Selection is also a normal header group. Priorities occupy their own row; the queue controller owns selection/filter state and assembles header, cards and visibility scheduling.
- `src/ui/`: header, sidebar, queue/header, queue/items, and shared renderers. Components import presentation contracts, render them, and manage DOM concerns such as scrolling, visibility, and image failures. They do not import controls, storage, or integrations. Layout and text-control styling use Tailwind utilities on elements; main.css retains only global foundations. Action receives optional caller-provided accessible labels; SecondaryActions renders floating actions beneath their category, revealed by hover or focus without reserving layout space. The ellipsis/popover interaction was removed at the user’s request. Input submission ignores Enter during IME composition. ItemCard owns assembly/visibility; ItemThumbnail owns image/selection/overlays; ItemPlayback renders playback. colors.ts shares status colors across borders, progress, and selected actions. VirtualGrid renders rows while shared/virtual-grid.svelte.ts owns virtualizer lifecycle and measurements; grid spacing is shared with markup. Header receives only control groups and jobs, not DashboardController. UI cleanup passes 226 existing tests, type checking, and production build; browser verification remains pending.
- `src/app/composition/`: creates services, controls, presenters, and integration runtimes; owns their start/dispose lifecycle. `integrations.ts` is the only core source importing a concrete integration.
- `integrations/bilibili/` now has three domains. `api/transport/` owns requests/response helpers/signing; `api/endpoints/` owns endpoint calls and validation; `api/adapters/` owns response conversion and fetching adapted pages. `data/models/`, `data/queries/`, `data/reconciliation/video/`, and `data/updates/` own data shapes, in-memory query adaptation, video reconciliation, and reconciliation batches submitted to the core library. `app/accounts/` owns known-account checks; `app/sync/` owns pagination/catch-up workflows; `app/metadata/` owns refresh policy; `app/controls/`, `app/services/`, and `app/presentation/` own actions, scheduling/locks, and rendering descriptions; `app/runtime.svelte.ts` assembles the integration. Tests mirror the source paths. Public names now distinguish BilibiliVideoRecord, asBilibiliVideoRecord, reconcileVideoMetadata, reconcileVideoStatus, videoKey (composite storage key), and normalizeAccountStatus. No record shapes or migration versions changed in this checkpoint.
- Integration implementation details stay behind `IntegrationDefinition`, `IntegrationRuntime`, and `LibraryProvider`; only `src/app/composition/integrations.ts` imports a concrete integration. Bilibili calls its reconciliation functions directly internally; the unused `ItemIntegration` interface and `bilibiliVideoIntegration` wrapper were removed.
- `src/data/models/item.ts` defines `ItemIdentity { integration, id }` and `AppItemRecord { identity, metadata, status }`. `id` is unique within an integration across its item kinds. `itemKey` encodes the full pair as a JSON tuple for storage keys, selection, invalidation, and cursor references. Metadata/status have no repeated item IDs or type tags.
- Persisted `AppItemRecord` defaults to opaque metadata and `ItemStatus { state }`; integrations retain their plain source structures. There are no storage-owned `ItemRecord`/`FeedRecord` aliases. Common ItemView metadata contains title, URL, thumbnail and publication date; status contains the manual state. Its separate PlaybackView contains derived ordered segments and totals. Views are never persisted. Bilibili owns CID matching, source duration evidence, retired parts, completion provenance, inventory completeness, and unattributed playback.
- `LibraryProvider.item(record)` adapts opaque persisted source metadata/status into an `ItemView`. Stored metadata is `unknown` to core; only the common user choice `status.state` is needed by generic writes. Bilibili's stored schema is unchanged. Its `presentation/item-view.ts` supplies common fields plus feed membership, ordering time, and `duration()` (whole-item total or null). These are query/display capabilities, not additional persisted fields. Partial inventories show an unknown total instead of treating the known subset as the whole item.
- `src/app/contracts/library.ts` defines transient `ItemView` and `FeedView`. `app/services/library/` owns reactive projections/registry, view-specific item filtering/sorting and sidebar counts. Shared record lookups, followed-feed selection, category/feed sorting and item-status counts live in `data/library/queries/`. `LibraryProvider` contracts live in `app/contracts/library-provider.ts`; integration definitions expose them as `library`. Data has no read-view or presentation models.
- There is no `LibraryItem` wrapper or `ItemSummary`: feed membership and ordering time each have one field on `ItemView`, consumed directly by filters and counts. `app/presentation/queue/items/playback-model.ts` formats the shared PlaybackView and chooses segment widths for card presentation. Duration formatting lives in `app/presentation/format/duration.ts`. No computed view, label, fraction or duration is persisted.

- Feeds now use `FeedIdentity { integration, id }`, unchanged `FeedMetadata { url, name, thumbnailUrl }`, and `FeedStatus { followed, priority, categoryId, metadataFetchedAt }`. `AppFeedRecord { identity, metadata, status }` declares its fields directly and stores identity once. Metadata-only updates use `Pick<AppFeedRecord, "identity" | "metadata">`; there is no intermediate `Feed` type. `feedKey` encodes references as JSON tuples; provider selection uses identity.integration. `FeedView.status.itemsLoadState` exposes the derived upload-loading state through `FeedStatusView`; the persisted `FeedStatus` stays unchanged. The integration derives this from its cursor, so there is no second persisted completion field.
- Feed persistence uses aggregate `feedRecords`; status includes nullable `metadataFetchedAt` for rejecting older metadata; feed metadata contains traits only. Preference controls cannot change this timestamp. Integration status extensions (including Bilibili pagination/head cursors and revisions) survive generic edits. Bilibili retains its source creator DTO inside video metadata and converts it at the feed persistence boundary.
- Accounts follow the same direct record pattern: `AccountIdentity { integration, id }`, `AccountMetadata { name }`, `AccountStatus`, and `AppAccountRecord { identity, metadata, status }`. Core status currently requires no fields (`object`); record presence means known/approved. Bilibili owns revision checking, history/dynamics cursors, and follow memberships. `approvedAt` and duplicated status identity are removed. Source writes pass account identity separately; older-history requests pair their previous status with identity to reject account switches.
- IndexedDB version 12 uses a metadata store containing only the current commit revision and aggregate `itemRecords`, `feedRecords`, and `accountRecords`, keyed by encoded identity pairs. Upgrades from versions 6–8 run the required item/feed/account migrations in one transaction; versions 9 and earlier gain revision tracking. All supported old versions move feed metadata.fetchedAt to status.metadataFetchedAt, preserving extensions and cursors atomically. Version 10 retains its commit revision. Account migration retains metadata extensions, revision and synchronization state while removing old account stores, approval timestamps and repeated identities. Keep migrations until the user verifies their extension reload.
- New backups use payload version 5 and aggregate item/feed/account collections. Readers accept versions 1–5 and legacy collections. A restart writes an independent snapshot within the existing backup set; subsequent commits create increments. No restore UI is introduced.
- Feed queue headers receive a thumbnail URL through the filter/queue presentation contracts and render a circular 40px image before the linked title. Other queue headers have no thumbnail.

Validation: 230 tests pass; type checking has zero errors/warnings and production build passes. Coverage includes versions 6–11 upgrades and rollback, preservation of source fields/cursors, commit-only publication, cross-connection revision serialization, library snapshot/delta handoff and gap recovery, direct incremental backup without full rereads, retry after failed writes, commits during snapshot writes, invalidation during increments, daily/restart snapshot recovery, and shared-checkpoint adoption across dashboards. Database version is now 12; backup payload version 5 identifies feed freshness in status. Coverage includes cleanup migration preservation and rollback of deleted stores/indexes, method-based views over plain source data, dependency boundaries and continued version-4 backup chains. Backup coverage also includes explicit delta planning, old-version chain replay, checksum compatibility, missing/corrupt-file rejection, retry after planning/write/checkpoint failure, queued changes during writes, and layer boundaries. Real Brave migration, UI and backup behavior still need user verification.

Sidebar filter-group headings show a right-aligned count of the filter buttons currently offered in that section (including Unassigned in Categories). Counts follow Show all filters; collapsing a filter group does not change its count. Individual filter buttons retain their unwatched-video counts.

Terminology: a **feed category** is the user-created classification referenced by `FeedStatus.categoryId`, defined in `src/data/models/feed-category.ts`. A **filter group** is a sidebar grouping of filter buttons (Priority, Categories, individual priority groups, or New). The sidebar contracts use `FilterGroup`, `SidebarGroup`, and `SidebarModel.groups`. Generic layout sections remain sections.

## Bilibili structured records — step 5 (2026-11-21)

- Account status groups followings, history and dynamics. Dynamics distinguishes completed coverage from a pending scan. Feed upload revision/freshness, latest head IDs and historical pagination live under status.uploads; shared feed preferences stay in their existing fields.
- Video metadata groups part inventory under parts.{complete,entries} and fetch timestamps under observation. Each CID part has its own observation lifecycle. Status groups CID playback and unattributed evidence under playback, separate from the manual state and knownPartIds. Embedded creators use {identity,metadata}, retaining their metadata snapshots.
- The user verified behavior and reloaded the extension. The completed Bilibili compatibility transforms and their registration/tests are removed, along with historical schema migrations. Current records retain the structured shapes; optional migration infrastructure remains for future changes.
- library/record-migration.ts defines the generic integration migration contract. Composition configures registered migrations before opening storage. IndexedDB opens/upgrades the schema, then migrates integration records in a separate atomic transaction before returning the connection. A per-integration version marker prevents repeats; changed records advance the library revision once. A failure rolls back records, marker and revision, closes the connection, and is retried on reopening. The schema version can already be 13 after a failed record migration; saved records are not partially rewritten.
- New backups use payload version 6. replayBackups retains its optional generic migration hook after verifying/replaying the original chain. No Bilibili legacy converter remains registered; older files remain readable but are not automatically converted to the current Bilibili shape. Legacy separate-collection payloads remain readable as before; a general restore UI and conversion of those older collections are still separate unfinished work. Startup backup capture sees the migrated records and revision.
- Validation: 234 tests pass, Svelte/TypeScript check reports no errors or warnings, and production build succeeds. Tests cover version-12 conversion, migration idempotence and rollback/retry, unrelated integration isolation, legacy playback evidence, all cursor groups and user choices, and version-5/6 backup-chain replay. Live behavior and reload have now been confirmed; step 6 and migration removal are complete. After removing the completed converters, 222 tests pass, type checking reports no errors or warnings, and the production build succeeds. Generic migration tests cover atomicity, rollback/retry, integration isolation, version markers, repeat opens, identity protection, and backup replay hooks.

## Bilibili domain refactor plan (completed; historical steps)

Steps 1–3 are implemented. Step 1: establish api/data/app ownership, split adapter placement between API conversion and app synchronization, clarify public names, move matching tests, and update dependency checks. Validation: 230 tests, type check, formatting, and production build. No persisted-shape or behavior change is intended; browser verification remains separate.

Step 2: history API conversion now returns HistoryVideoUpdate (snapshot plus incoming playback status/evidence), never initialized persisted metadata. Pure history reconciliation and aggregate snapshot reconciliation live in data/reconciliation/video; history retains existing metadata and only fills missing thumbnails. Update modules retain atomic reads/writes, revision checks, cursor guards, and creator persistence. Access contracts remain under data/access; storage-backed factories/readers live in data/access/storage. Account reads accept AccountIdentity; BilibiliSession belongs to api/endpoints/session.ts. FeedVideoBatch and HistoryVideoUpdate are data-owned input shapes. API adapters cannot import reconciliation/access implementations; the boundary test enforces this. No persisted-shape changes. New tests cover sparse-history merge preservation, initialization, and rollback when a later snapshot is invalid.

Step 3: thin history/followings/feed-video wrappers are folded into their owning stateful controls. RefreshState is a data model; data/storage/refresh-state.ts reads/writes the existing local-storage key and shape. app/services/scheduling.ts only decides when refresh is due and computes outcome updates. BilibiliControl owns its single timer through idempotent start/dispose; runtime no longer retains timer cleanup. Controls guard against disposal after lock acquisition and cancellation while awaiting storage. The automatic/manual flag is passed per invocation instead of stored as shared mutable state. Tests cover timer ownership, late lock callbacks, persisted-state compatibility, and refresh policy. No schema migration is needed.

Remaining sequence:

4. Review and agree nested account/feed/video shapes and creator identity representation before changing persistence. Group by meaning/lifecycle rather than nesting every field. Account revision remains account-wide.
5. Implement the agreed shapes with database migration and compatibility for older backups; verify source evidence, cursors, custom fields, and user edits survive.
6. Verify in Brave and remove migration support only after explicit confirmation. Tests alone do not complete this checkpoint.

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
functional default queue or automatic background history ingestion yet; manual history loading updates video/status records. Browser persistence was confirmed by the user on 2026-11-12. History is a source of video/status updates; account status carries its cursor. The user verified migration behavior on 2026-11-13. Completed/replayed live evidence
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

Database qube, version 4, uses idb for promise-based IndexedDB access. Storage access contracts live in src/storage/access.ts. Application operations in
src/app/item-operations.ts, feed-operations.ts, account-operations.ts, and source-operations.ts compose those accesses, including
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

saveItem uses storage.write with transaction-scoped accesses across all seven stores, reads current metadata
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
shared feed freshness, and retained status/preference extensions. The user confirmed the Brave Beta persistence checklist passed on 2026-11-12: saved details and watched/ignored flags survive reload, reopen, and metadata refresh without duplication. History contributes typed playback fields to shared video status; credentials and raw history rows are not persisted.
Account identity is checked before/after fetching and known status is checked again in the page-write transaction.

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

## Manual history persistence (current)

The user confirmed known-account behavior. Each manual history page now saves all
supported records, account-attributed raw history evidence, and the next cursor in one
transaction through writeAccountUpdates. The UI advances only after commit and refreshes
the saved-items list from the database. Version 3 adds importCheckpoints keyed by
(integration, accountId, kind); history checkpoints include a revision, next cursor,
seen cursors, page count, and stop reason. Concurrent/stale writes fail on revision
mismatch. Resume loads the current account's checkpoint after reopening. Recent-history
reload starts a new traversal without deleting retained observations or older items.
Empty pages finish; absent/malformed and repeated cursors stop with an explanation.
Unsupported-only pages can continue. Fetch and account verification failures do not
advance checkpoints. Existing known accounts and library records survive migration.

New videos get incomplete metadata from history (unknown publication, no inferred parts,
a reported creator if present, unfollowed by default). Existing richer item/feed metadata
is preserved. Status.history holds normalized observations per account; exact observations
are deduplicated. Raw CID, position, duration, timestamp, and completion report survive
reload and are displayed in each saved item's expandable Saved history section. No history
observation changes watched/ignored or becomes validated per-part completion yet; live
completion/replay validation remains necessary. Later metadata refreshes preserve history.
The previous sections describing in-memory-only history are historical checkpoints;
this section supersedes their persistence status.

Validated with 58 tests, type checking, and production build. Tests cover restart/reopen,
reimport deduplication, manual watched/unwatched and ignored preservation, metadata
preservation, separate account checkpoints sharing items, atomic rollback, concurrent
checkpoint revisions, end/repeated cursors, failed final account verification, resume,
and version-2 account retention during the version-3 migration. Live browser persistence
and resume verification remains pending.

## Account/status and source-update design (current; supersedes history persistence design above)

History is an external source, not an entity. HistoryRecord is a transient API DTO only.
Do not persist raw history rows or introduce a separate import/checkpoint entity.
Core account contracts mirror item contracts: Account identity (integration, accountId),
AccountMetadata, and AccountStatus. Persisted account presence means known/approved;
there is no redundant known flag. Metadata currently includes name; status holds
approval time and a revision used for concurrent-update detection. Accounts on the
same platform are independent and feed one shared item library.

BilibiliAccountStatus extends core status with historyCursor, historySeenCursors,
historyStopReason, and historyPages. No separate cursor store. Storage exposes
loadAccountRecord/saveAccountRecord, with physical accounts and accountStatuses stores.
API session summaries are named BilibiliSession, distinct from persisted BilibiliAccount.

Integration history-source.ts owns account checking, fetching, pagination, and conversion
through api/history-update.ts. It depends on injected loadAccountStatus/applyUpdates
accesses supplied by application composition. src/app/source-operations.ts applies
video/status updates and the next account status atomically, checking approval and
revision inside that transaction. Existing richer metadata is retained; initial partial
video metadata is used only for new items. No source DTO reaches storage.

BilibiliVideoStatus retains latestPlayback per CID, reportedCompletedAt for cumulative
unverified completion reports, and unattributedPlayback when CID is absent. Older and
repeated evidence cannot replace newer playback. reportedPart is diagnostic only.
completionVerified=false prevents raw history evidence from promoting watched while
live completion/replay validation remains pending. Existing validated completedAt,
watched/ignored flags, and other status extensions are preserved. The UI now shows
Playback progress, not a Saved history list.

Version 4 migrates knownAccounts into accounts/accountStatuses, moves version-3 cursor
records onto account status, consolidates legacy status.history arrays into playback
fields, and removes both obsolete stores and history arrays. Legacy schema handling is
isolated under storage/indexeddb/migrate.ts and imports no active integration models.
Its legacy shapes exist only for migration. Source updates and metadata refreshes use
the regular reconciliation path after migration.

Validation: 61 tests pass; type checking and production build pass. Migration tests cover
version-2 accounts and version-3 cursors/history, retained approvals/flags, latest playback,
cumulative unverified reports, removed obsolete storage, and existing indexes. Source
checks cover account isolation, atomic rollback, revision conflicts, resume, repeated and
stale evidence, and preserving richer metadata. The user verified migration behavior on 2026-11-13.

## Migration cleanup and creator preferences (2026-11-13; current)

The user verified the account/status migration and explicitly requested removal of legacy
support. Migration code, legacy types, and migration-only tests have been removed.
openLibrary still opens version 4: fresh databases create the seven current stores,
existing version-4 databases open unchanged, and versions 1–3 abort with a clear error
instructing use of the previous migration-capable build. Aborting does not change their
version or data. No automatic deletion/reset is performed. Historical migration details
above describe the retired code, not a currently supported upgrade path.

Saved creators experiment now lists stored creator metadata through the registered feed
view, with local priority and category editing. Blank priority clears it; assigned values
must be positive integers. Categories are entered one per line, trimmed, empty entries
removed, and deduplicated. These edits do not change platform follows or local follow
state. Preference patches read the current record inside a transaction, preserving
concurrent follow changes and extension fields. Background refresh retains unsaved
editor drafts; explicit Refresh reloads them. Followed-creator import remains pending.

Validation: 63 tests, type checking (no warnings), production build, and diff whitespace
check pass. Tests cover fresh/reopened version-4 databases, unchanged rejected versions
1–3, partial preference edits with concurrent follow changes, normalization, clearing
priority, and persisted creator preferences after reopening. Browser review of the new
creator editor remains pending.

## Permanent library UI (2026-11-13; current)

The user verified saved-creator preferences and requested replacing the experiment UI.
The dashboard now renders Library, QueueFilters, VideoCard, and compact HistoryControls;
no experiment components are mounted. Older experiments remain isolated in their folders.
The shell uses simple borders, sizes, font weights, padding, and gap, without the old
color theme. Thumbnail overlays use the system canvas background solely for legibility.

Sidebar: ALL, exact priority buttons 1–7, then feeds linked to any known video grouped
by priority (unassigned last), sorted within groups by integration/platform then name.
Not limited to followed feeds yet. Main panel: All/Unwatched/Watched, default Unwatched;
Unwatched excludes both watched and ignored. All includes ignored; Watched requires
watched even if ignored. Feed pages provide seven priority assignment buttons. Priorities
are now validated as 1–7. Collaborations match any linked feed but render once.

Cards use a left-to-right, top-to-bottom responsive grid, thumbnail first, metadata below,
and watched/ignored toggles over the thumbnail's top-left. Missing thumbnails have a
placeholder; Refresh details fetches metadata without an automatic request fan-out.
Sorting uses the latest known publication or part contentChangedAt, unknown last, with
ID tie-breaks. metadataFetchedAt is not treated as publication/update time. All writes
are followed by a database reload. History loading, resume, and unknown-account
confirmation remain available in the header. Creator category editing is not exposed
in the new layout; stored categories are preserved.

Validation: 67 tests pass, including exact priority/collaboration matching, status rules,
linked-feed grouping, and publication/content-update sorting. Type checking and production
build pass. Browser layout review remains pending; no visual browser verification claimed.

## Next API investigation

Source inspected: https://github.com/NanmiCoder/MediaCrawler/blob/main/media_platform/bilibili/client.py
Its creator-followings method uses GET /x/relation/followings with vmid, pn, ps.
Its creator-video method uses GET /x/space/wbi/arc/search with mid, pn, ps, order.
The client signs requests using WBI keys, falling back to /x/web-interface/nav for keys,
and carries session headers. These are implementation evidence, not a live Qube test.
Next: validate followed feeds for an approved account, then creator upload pagination
independent of history. Confirm pagination completeness and session/signing behavior
in Brave before persisting follow removals or claiming complete upload coverage.

## Automatic details and UI refinements (2026-11-13; current)

Bilibili Infinite History's current history importer maps cover from item.cover or
item.covers[0], along with view_at; its history snapshot does not include publication
time. Source: https://github.com/mundane799699/bilibili-history-wxt/blob/main/entrypoints/background.ts
Qube now retains and normalizes history cover URLs to HTTPS. Source updates fill a
missing thumbnail without replacing richer existing metadata. Publication time still
comes from video details, not viewing time.

Manual details loading is no longer part of the normal card flow. Cards near the viewport
request missing metadata automatically (thumbnail, publication date, or complete parts).
A per-library queue serializes and deduplicates requests, checks stored completeness
before fetching, and stops queued work on component destruction. Failures remain visible
on the card with an explicit Retry details control; no automatic retry loop. Existing
partial saved records are filled as they enter view without a migration. Saves still
reconcile against the latest stored status and reload the library afterward.

Watch/ignore overlays are borderless with translucent backgrounds. Cards and controls
use small rounded corners. Dates render local time as yyyy-mm-dd hh:mm:ss in 24-hour
format. Feed name and seven priority buttons share one horizontal row (scrollable if
needed). Validation: 72 tests, type checking, and production build pass. Tests include
queue serialization/deduplication/retry, fixed date format, history covers, and preserving
richer metadata when filling covers. Browser visual verification remains pending.

## Full-history loading and status counts (2026-11-13)

Load all history starts at recent history and walks older pages sequentially with a
500ms inter-page pause, until the source has no usable next cursor or repeats one.
Every page commits before continuing. Stop finishes the in-flight page and preserves
the saved cursor; closing the dashboard also stops further pages. Failure stops the
run without discarding committed pages. Account confirmation preserves the requested
load mode, so confirming a new account can continue the full-history operation.
This loads all history still exposed by Bilibili, not history already expired remotely.

Status buttons now read All (n), Unwatched (n), Watched (n), and Ignored (n). Counts
respect the current sidebar filter and do not depend on the selected status button.
Watched/ignored flags may overlap, so those counts are not disjoint. Small button
boxes use greater horizontal padding (px-3 py-2, or px-2 py-1 for compact retries).
Validation: 76 tests, type checking, build, and whitespace check pass. Added coverage
for full-history pagination, stop/resume position, failures after committed pages,
and status counts scoped to the selected feed. Browser review remains pending.

## Thumbnail playback progress (2026-11-13)

Cards now show an 8px playback line at the bottom of the thumbnail and a bottom-right
watched/total duration badge with a translucent background. All text on translucent
card backgrounds uses semibold weight. Integration-specific ThumbnailProgress renders
the projection from video-progress.ts; the core card only composes it.
Multipart lines use one segment per active part, ordered by position and weighted by
known duration. When any duration is unknown, segments have equal width. Aggregate
watched time sums recorded positions; missing playback contributes zero, invalid/stale
playback is unknown. Retired parts do not contribute. Incomplete inventories are labeled
Known parts. Manual watched flags do not invent playback time. Completion reports may
fill the relevant segment for display without validating completion or changing status.
Missing durations show a dash; times use m:ss or h:mm:ss. Unknown CID evidence is not
assigned to a metadata part by its reported page number.
Validation: 82 tests, type checking, production build, and whitespace check pass. Tests
cover multipart totals, reported completion, stale/mismatched evidence, retired parts,
unknown metadata, and duration formatting. Visual review remains pending.

## Followed-feed loading (2026-11-13; current)

The user verified thumbnail progress/UI behavior and requested followed-feed loading.
LibraryControls replaces HistoryControls and offers Load followed feeds with existing
approval, progress, Stop, and error controls. The integration calls the current account's
/x/relation/followings using vmid, pn, ps=50, order=desc and the existing credentialed
request helper. No extra permissions, WBI signer, or header override were added. Primary
request-pattern evidence: https://github.com/yyngfive/bilibili-following/blob/master/following.py
Live authenticated behavior in Qube/Brave remains unverified; errors are surfaced rather
than treated as an empty list.

The full list is collected before storage changes, with 500ms between pages. Each page
must supply an array and valid total; totals must stay consistent, IDs must be unique,
and unique count must reach total. Null lists, malformed rows, duplicate pages, early
empty pages, transport/API failures, and account changes reject the load. Stop/close
leaves saved follows unchanged. Known status is checked before fetch and in the final
write transaction; account revision prevents stale simultaneous writes. Separate API
requests cannot provide an atomic server snapshot if a remote list changes mid-load.

BilibiliAccountStatus now retains followedFeedIds and followingsFetchedAt. The write
saves creator metadata, preserves local priority/categories and other preference fields,
and recomputes affected FeedUserState.followed as the union of known account memberships.
Removing membership for one account does not remove another account's follow. Unfollowed
feed/item records are retained. No schema bump or new persisted entity is needed.

Sidebar groups now contain only followed feeds, including feeds with no known videos;
ALL still includes all known videos. Existing exact-priority video matching is unchanged.
A new followed feed can have an empty panel until creator-video loading is implemented.

Validation: 90 tests, type checking, production build, and whitespace check pass. New
tests cover normalization, request parameters, pagination completeness, account switching,
unknown accounts, repeated/truncated/changing lists, cancellation, verified empty lists,
combined memberships, retained preferences, stale revisions, and transactional rollback.
Next live check: Load followed feeds in Brave. Creator-upload fetching remains next.

## Feed-first library filtering (current)

The sidebar selects followed feeds first: all followed feeds, exact priority among
followed feeds, or one followed feed. The main panel is the deduplicated union of known
videos created by those feeds, followed by status filtering and sorting. This supersedes
the earlier ALL behavior that included unfollowed creators. Status counts use the same
feed-filtered union. A collaboration appears if any selected followed creator is linked,
but an unfollowed collaborator cannot satisfy a priority predicate for the followed one.
Unfollowed/unknown-creator videos stay stored but do not appear in this library view.
Creator labels on cards are selectable only for followed feeds. If the selected feed
is no longer followed after refresh, the selection returns to all followed feeds.
Validation: 91 tests, type checking, and production build pass, including all/priority/
single-feed restrictions, mixed collaborations, count scoping, and no-followed-feed cases.

## Feed video loading (2026-11-13; current)

User verified followed feeds and feed-first filtering. Selected feeds now offer Load
latest videos (page one, restarts scan) and Load older videos (one page per click).
BilibiliUpStatus extends existing FeedUserState with videoCursor (nextPage, total,
seenIds), videosRevision, and videosFetchedAt. The cursor and video updates commit
atomically; concurrent loads reject stale revisions, local preference edits survive.
No schema bump or migration. Public upload metadata does not import account watch state.

The API uses /x/space/wbi/arc/search with mid, pn, ps=30, order=pubdate. WBI keys
come from nav for each page; @noble/hashes supplies the required MD5 implementation.
Protocol references: https://github.com/NanmiCoder/MediaCrawler/blob/main/media_platform/bilibili/help.py
and https://github.com/NanmiCoder/MediaCrawler/blob/main/media_platform/bilibili/client.py
Response reference: https://github.com/yi-zhu/bilibili-API/blob/master/docs/user/space.md

Upload rows supply partial metadata, thumbnails, publication timestamps, and feed
membership. They do not invent playback or part inventories. Empty partial part lists
retain existing inventory completeness; newly discovered videos use automatic detail
loading as they become visible. Existing creator links are merged, videos deduplicate
by BVID, and watched/ignored flags persist. Records absent from the API are not deleted.

Backfill covers only this endpoint's exposed upload list, not all possible video formats
or guaranteed collaboration coverage. One page is fetched per click. Changed totals,
repeated IDs, truncated pages, and API errors stop without advancing the cursor. Remote
same-count edits can still shift offset pagination undetectably; restart latest to rescan.
Reaching the end describes this scan, not a permanent guarantee of complete coverage.
Live authenticated requests remain to be verified in Brave Beta.

Validation: 94 tests, Svelte/TypeScript checking, production build, and whitespace checks pass. Tests cover WBI signing, malformed/truncated responses, metadata/flag preservation, cursor revisions, shifted pages, and atomic rollback.

## Feed loading proxy fix (2026-11-13)

Brave testing exposed a DataCloneError: the selected feed passed through Svelte state
was a proxy and became a creator in the upload snapshot. loadFeedVideos now accepts
only a feed ID and reads the plain saved feed and status together before fetching.
UI proxies no longer reach reconciliation or IndexedDB through this path.
Regression coverage exercises the request-to-save path with a proxy selection and
checks video persistence and cursor advancement. All 95 tests, type checking,
production build, and whitespace checks pass. Live retry remains pending.

## Load all videos and opening-time catch-up (2026-11-13)

Each selected feed now has Load all videos, processing from page one through the upload
list with 500ms between pages, progress, and Stop. Committed pages remain available;
Load older videos resumes the backfill. Leaving the feed stops further pages.

Dashboard mount starts Refresh updates once: current Bilibili account history, then
all saved followed feeds sequentially. The same button retries manually. Controls
share a dashboard busy flag, preventing overlapping manual/automatic loads within that
dashboard; cross-tab stale writes still fail revision checks. Stop/close stops subsequent
requests. History requires known-account approval and checks identity before/after each
page; an unknown account exposes the existing confirmation UI, never silently approves.
Public feed metadata refresh can proceed independently of account-history approval.
Errors remain visible; a feed error stops the remaining feed batch rather than repeatedly
hitting a potentially rate-limited endpoint. History errors do not block public feeds.

BilibiliUpStatus.videoHeadIds stores the first page's IDs as a catch-up boundary, separate
from videoCursor for older-page pagination. Automatic refresh starts at page one and
processes pages through overlap with that boundary (or the source end). For existing
records without head IDs it uses the saved backfill seenIds. Intermediate pages save
items/revision but retain the old head marker; only reaching the boundary advances it.
BilibiliAccountStatus.historyLatestViewedAt provides the analogous history boundary.
History catch-up processes timestamps equal to the boundary and continues until strictly
older to avoid missing ties, or until an empty page. Its fallback for existing records
is the saved older cursor time. Unknown/unusable/repeated pagination fails without
advancing the completion marker. Catch-up retains older-history pagination fields.

With no saved boundary, automatic loading establishes one with a single recent page,
including an older-page cursor for new records. Full backfill remains explicit through
Load all. No schema bump, raw history entity, or new store is introduced. Feed offset
cursors remain unchanged during catch-up; if uploads changed their totals, older-page
continuation rejects and requires restarting latest/all. This avoids claiming an old
page number is still safe. Existing API coverage limits still apply.

Tests cover full feed pagination, Stop, multi-page catch-up, marker advancement only on
completion, interrupted retry, history timestamp ties, unknown accounts, repeated
cursors, bootstrapping, and retained older cursors. Live Brave verification is pending.
Validation: all 102 tests pass; Svelte/TypeScript checking reports zero errors/warnings,
production build and whitespace checks pass. No commit made.

## Opening refresh includes followed feeds (2026-11-13)

Opening the dashboard and Refresh updates now run history catch-up, a complete followed
feed refresh, then video catch-up using the newly read saved follow union. Newly followed
creators participate immediately; unfollowed creators are excluded unless another known
account still follows them. Approval, account checks, progress, Stop, and atomic follow
replacement reuse the existing follow loader. Failed follow refresh keeps saved membership
and displays the error; video refresh can still use the saved feeds. An account already
awaiting approval is not asked for personal follow data before confirmation.

## Exclusive item states and Watch Later (2026-11-13; current)

ItemStatus now has itemId and state: ItemState, a string-literal enum of unwatched,
watched, watch_later, ignored. This supersedes the independent watched/ignored booleans.
setItemState atomically replaces the state while preserving integration fields. There
are no combinations of flags. Clicking the active thumbnail action returns to unwatched;
clicking another selects only that state. ItemStateButtons uses checkmark (Mark Watched),
clock (Watch Later), and slashed-circle (Ignored), with accessible labels and tooltips.
The active icon has an inset outline and stronger translucent background; unwatched has
no active icon. Icons use heavier strokes, modest corner rounding, no decorative colors.

Watch Later has its own counted filter and remains included in Unwatched, preserving the
queue definition of all minus watched minus ignored. Metadata and partial history keep
Watch Later. Verified whole-video completion promotes it to Watched; Ignored remains
Ignored. New parts reopen Watched to Unwatched without clearing Watch Later or Ignored.
Existing Bilibili history still does not verify whole-video completion automatically.

IndexedDB version 5 performs a one-time upgrade from version 4, converting old flags:
ignored wins over watched when both were true; neither becomes unwatched. The migration
removes the old keys and retains all flavor fields and other stores. Invalid old flags
abort the entire upgrade. New databases use version 5 directly; version 1–3 remains
unsupported. Remove the dedicated migration module after the user verifies conversion.
Tests cover all state transitions, retained playback evidence, filter/count behavior,
Watch Later reconciliation, persistent migration, and rollback of a malformed migration.
Live visual and migration verification remains pending in Brave Beta.
Validation: 106 tests pass, Svelte/TypeScript checking has zero errors/warnings,
production build and whitespace checks pass. No commit made.

## Aggregate dynamics and unlabeled queue (2026-11-13; current)

User reloaded the item-state migration and requested its removal. The version-4 upgrade
module and its migration tests are removed; version 5 opens normally and fresh DBs
create version 5. Versions 1–4 are explicitly rejected without mutation. No database
reset is needed for the user's upgraded library.

Unwatched now means state === unwatched (unlabeled), excluding Watch Later. All four
non-All status filters and counts match exactly; this supersedes the earlier inclusive
Unwatched behavior.

The user follows ~700 channels. Startup must not scan individual UP video lists. Opening
refresh now loads history, the followed-feed membership list, and aggregate dynamics.
It no longer enumerates creators to request their uploads. Selecting a feed mounts its
keyed controls and triggers one creator catch-up, waiting until the shared dashboard
loader is idle. Leaving the panel stops subsequent pages. Manual latest/older/all
buttons remain. The automatic attempt is once per mount, not on each reactive refresh.

Dynamics API: https://api.bilibili.com/x/polymer/web-dynamic/v1/feed/all with type=video,
platform=web and opaque offset for pagination. It uses the existing cookie-bearing
request helper, no additional permissions or header overrides. Primary implementation:
https://github.com/Yuelioi/bpi-rs/blob/main/src/dynamic/client.rs
Envelope model: https://github.com/Yuelioi/bpi-rs/blob/main/src/dynamic/all.rs
Archive and author fields: https://github.com/PastGone/bilibili_go/blob/master/dynamic.go
The endpoint may return other activity types; only direct DYNAMIC_TYPE_AV archive entries
become video snapshots. Reposts are skipped so the reposter is not mistaken for the
creator. Blocked/deleted entries are skipped. Malformed upload rows fail the page.
Snapshots merge creators per BVID, preserve complete part metadata and item state, and
do not assert a dynamic post timestamp is a video's publication date. Missing publication
and part metadata use the existing visible-card automatic detail loader.

BilibiliAccountStatus.dynamicsHeadIds stores the first page's dynamic IDs solely as a
catch-up boundary, with dynamicsFetchedAt recording completed refresh. No dynamic/history
entity is persisted. First use loads one recent page; subsequent refresh follows offsets
until encountering the saved boundary or source end. Intermediate snapshots and account
revision commit atomically without advancing the head marker. Stop/failure can safely
retry from newest. Repeated offsets/entries fail; known-account and before/after session
checks prevent mixed-account writes. Dynamics do not change followed membership; library
filtering still restricts display to the followed-feed union. API coverage is the current
account's visible activity stream, not a full archive of every followed creator.

Live authenticated dynamics and panel-selection behavior await Brave verification.
Validation: 112 tests pass, type checking reports zero errors/warnings, production build
and whitespace checks pass. No commit made.

## Sidebar counts and unassigned priority (2026-11-13)

Every sidebar selection (ALL, priorities 1–7/None, and each followed feed) shows a
right-aligned count of saved unlabeled/unwatched videos, independent of the current
main-panel status filter. Counts update from refreshed stored records. One pass over
unwatched items counts a collaboration once for ALL and once per matching priority,
while each linked followed creator gets its own count. Unfollowed creators do not
contribute. Zero counts remain visible.

None is the eighth priority choice in both the sidebar and feed assignment controls.
It represents null, filters exactly unassigned followed feeds, and clears an assigned
priority through the existing storage operation. No schema change. Sidebar priorities
use one column on narrow layouts and two on wider layouts to allow room for counts.
Validation: 113 tests, type checking, production build, and whitespace checks pass.
New coverage compares sidebar counts with each actual filter, including unassigned,
collaborations, excluded states, unfollowed creators, and subsequent changes.

## Feed categories (2026-11-13; current)

The user verified all prior implemented behaviors. Their pending UI/loading verification
checkpoints were removed from TODO; research and unimplemented features remain.

FeedUserState now holds categoryId: string | null instead of a category-name list.
FeedCategory is an independent { id, name } record, so empty categories persist and
renaming preserves assignments. Application operations create, rename, list, and remove
categories through storage accesses. Names are trimmed and case-insensitively unique;
Unassigned is reserved. Assignment validates the category in the write transaction.
Removal unassigns all matching saved feeds, including unfollowed feeds, and deletes the
category atomically, preserving other preferences and integration cursor fields.

Shared CategoryButtons appears below a feed's title/priority row and in the sidebar
between priorities and individual feeds. Feed buttons assign exactly one category;
Unassigned clears it. Sidebar selections filter the followed-feed union by category and
show right-aligned unlabeled/unwatched counts, with collaborations counted once per
category. Add category opens an inline form. Hover or keyboard focus reveals Rename and
Remove actions; touch layouts keep actions visible. No nested buttons. Deleting the
currently selected category returns its filter to Unassigned.

Database version 6 adds a categories store. One-time version-5 upgrade creates named
categories from prior experimental lists, keeps the first nonblank name as each feed's
single assignment, retains additional names in the catalog, and strips the old list.
It retains priorities, follow membership and cursor extensions. Empty lists become null.
Malformed legacy lists abort the entire upgrade. Earlier DB versions remain explicitly
unsupported. Fresh version-6 databases need no migration. Remove the migration only
after the user verifies this new upgrade.

Validation: 119 tests pass, covering CRUD, persistence, duplicate-name races, category
removal/assignment ordering, stable rename identity, retained preferences, exact category
filters/counts, and migration rollback. Live category UI verification is pending.

## Category cleanup and queue multiselect (2026-11-13)

User verified categories and reloaded the extension. Removed the one-time version-5
category migration and its tests; fresh and existing version-6 databases work, versions
1–5 are rejected without mutation. Verified category checkpoints removed from TODO.

Category creation now always shows a New category input and Save button in both shared
category controls. Enter submits, successful creation clears the input, and failure
retains it. No Add category or creation Cancel button. Rename remains a separate inline
form with Cancel.

QueueItems owns multiselect controls and card selection. Multiselect exposes checkboxes,
selected-card outlines, Select all, Clear selection, selected count, and Mark Watched /
Watch Later / Ignored bulk actions. Thumbnail clicks toggle selection instead of opening
the video while in selection mode. Select all captures current filtered items, including
items below the viewport, but does not select videos arriving afterward. Hidden records
are pruned from selection, and changing sidebar or status filters resets selection via a
keyed component. Done clears selection and exits the mode.

setItemStates deduplicates IDs and updates the entire selection in one transaction,
reading latest persisted statuses and retaining integration playback fields. Any missing
item or write error rolls back the batch. The UI refreshes from storage afterward and
clears successful selections. Item controls and further bulk updates wait for the current
write; selected IDs are captured before asynchronous work. Failed updates expose errors
and retain the current selection for retry.

The dashboard uses the viewport height with a fixed header above a bounded two-column
area. Sidebar and main queue each scroll independently; overscroll stays within the
active panel. The main panel's content keeps natural height inside its scroll container.
Validation: 119 tests pass, type checking and production build pass; live multiselect,
category-input, and independent-scroll verification remains pending.

Category order now places Unassigned after all named categories in both locations. On
feed pages the creation input and Save sit to its right and expand across the remaining
row; the sidebar retains its vertical layout. The selected feed title opens its platform
URL in a new tab. Type checking, production build, and whitespace checks pass.

Category removal now requires a browser confirmation naming the category and explaining
that its feeds become Unassigned without deleting feeds/videos. Cancel performs no write.
The shared control applies this to both sidebar and feed-page removal actions.

Category pages now list their followed feeds above the video queue, including feeds
without known videos and regardless of the selected video-status filter. Unassigned
uses the same view. Entries are ordered by platform/name and open that feed's panel;
the section shows its feed count and an empty-category message. This follows the
library's existing followed-feed-only scope. Type checking and production build pass.

## Video recency and status tints (2026-11-13)

Metadata backgrounds use the displayed publication/content-update time: under 6 hours
light red, 6–24 hours light orange, 1–7 days light yellow; older, unknown, and future
timestamps stay untinted. A single queue timer updates recency once per minute.
Thumbnail borders and recorded-progress fills are blue for Watched, green for Watch
Later, and gray otherwise. Coloring does not change the recorded progress fraction.
This is a user-requested exception to the earlier color-free styling preference.

## Large-library rendering and refresh (2026-11-13)

- Queue cards use a responsive, measured virtual row grid backed by @tanstack/virtual-core. Only viewport rows plus three overscan rows mount; natural card heights and independent main-panel scrolling remain. Filter changes reset queue scroll. Select All still selects every filtered item, including unmounted cards.
- Application storage records affected item IDs and feed/category changes only after commit. Incremental refreshes reread affected item/status pairs, retaining unchanged record references. Reads are serialized with initial/manual full refreshes; source page callbacks share this path. Notifications are local to the dashboard instance, not cross-tab synchronization.
- Library arrays use raw reactive state; selected scope sorting is shared by counts and status filtering. Sort timestamps are calculated once per record per sort; feed preference reads run concurrently.
- Initial/manual refresh still reads the full library. Consider indexed paging or lightweight queue summaries only if measurements show this remaining cost warrants it.
- Prior behavior was user-verified. TODO now separates the three integration/model investigations and automatic completion into Backlog.
- Validation: 121 tests passed; Svelte checks and production build passed. An isolated headless Brave Beta fixture with 20,000 variable-height records mounted 15 initial cards, reached the final item, resized to one column, and filtered down to three records successfully. User verification with the real library remains in TODO.

## UI refinement (2026-11-14)

- Buttons use compact borderless defaults, gray hover backgrounds, and an inset one-pixel dotted hover outline that does not change layout. Keyboard focus remains visible.
- Only video cards have rounded corners; controls, category inputs/menus, and thumbnail overlays have square corners.
- Global loading controls appear at the top left in a labeled Bilibili group. Refresh library remains an application-level action beside the title; individual-feed loading stays on its feed page.

## Backup format decision (2026-11-14)

- Removed the Bilibili Infinite History file importer, its UI, parser, operations, and dedicated tests at the user's request. The third-party format is contingent and must not define Qube's backup format.
- Future backup export/import should use Qube's own versioned data format; this remains on TODO.
- All earlier UI/performance behavior was user-verified. Those TODO checkpoints and the smart-playlist task were removed; existing filters suffice.

## Periodic refresh (2026-11-14)

- Simplified at the user's request: refresh silently every five minutes while the dashboard is open. No interval/Off controls, opening-time refresh, visibility-triggered refresh, or status timestamps in the UI. Use Refresh updates for immediate refresh.
- Timer ticks reuse history/followings/dynamics refresh, skipping busy loads, pending account confirmation, and recently completed refreshes. No bulk UP sweep. Timers stop when the component is destroyed; no service-worker background schedule.
- Existing exclusive Web Lock prevents concurrent Bilibili loads across tabs. Last finish/success/failure remains persisted locally for due checks and diagnostics; old interval settings are ignored.
- Automatic progress/completion/errors are not displayed; unknown accounts still require explicit confirmation. Manual loads show normal progress/errors.

- User verified the simplified five-minute periodic refresh; removed its verification checkpoint from TODO.

## Sidebar visibility (2026-11-14)

- Show all filters is an accessible switch at the top of the sidebar, off by default on each dashboard opening. With it off, ALL, priorities, categories (including Unassigned), and individual feeds appear only when their unwatched count is positive. Empty feed groups and the empty priority section are hidden.
- Visibility responds to count updates without changing the active queue filter. Category creation remains available. Feed-page category assignment continues to show all categories.

## Watched status during first detail load

- Initial part discovery from incomplete metadata must not be treated as evidence that a creator added parts. Metadata reconciliation preserves Watched when the previous item did not have a complete part inventory, while still recording the discovered part IDs.
- Once a complete inventory exists, a subsequent added part still reopens a watched video. Added a storage regression covering both empty and partially known initial inventories, persisted manual Watched, and later genuine additions.

## Queue search

- Queue search matches a case-sensitive literal substring of the video title. No trimming, tokenization, regex, or fuzzy matching; empty search shows all otherwise matching records.
- Search composes with the selected sidebar scope and status. Status-button counts reflect search results, sidebar counts remain global, and date ordering is preserved. Search changes reset queue scroll and multiselect through the existing keyed queue boundary; Select All applies to the matching queue.

## Automatic folder backups

- User verified all preceding UI behaviors; removed their verification checkpoints. New backup verification remains in TODO.
- BackupControls in the header lets the user designate a folder. Qube creates a “Qube backups” subdirectory. In Brave Beta, the directory picker is disabled by default: enable brave://flags/#file-system-access-api and relaunch. Feature detection displays setup instructions when unavailable. Reconnect explicitly requests permission again; automatic runs never prompt.
- src/backup owns the version-1 gzip JSON format, consistent domain capture, filesystem adapter, checkpoint storage, and write/cleanup engine. src/app/backups.ts composes scheduling with application commits; no library database schema change.
- The portable envelope contains a SHA-256 checksum and payload: format/version, chain UUID, sequence, createdAt, snapshot/increment kind, previousChecksum, records, and deleted record keys. Seven collections preserve core and integration-specific data: items, itemStatuses, feeds (feed plus fetchedAt), feedStatuses, categories, accounts, accountStatuses. Item-feed indexes are derived, not exported; browser credentials, directory handles, and transient UI/refresh diagnostics are excluded.
- Files are named qube-<chain UUID>-<12-digit sequence>.json.gz. Sequence-only filenames let retries safely replace an uncommitted file even if the next attempt crosses midnight and becomes a snapshot.
- First backup and first run on a new local calendar day are full snapshots. Committed application writes schedule a backup with one-second batching. A one-minute wake checks daily rollover and retries failures. Startup rescans current records against hashes from the last successful backup, recovering changes committed before the dashboard closed. Intermediate changes within a batch are coalesced; this is state recovery, not an audit log.
- Hash comparison uses canonical JSON. Incremental files contain complete changed records and deleted keys. Capture runs in one read transaction; mutations committed during/after capture trigger a subsequent pass. The checkpoint advances only after the gzip file closes and read-back checksum verification succeeds. Backups are serialized across dashboard tabs using a Web Lock.
- Directory handle, chain identity, per-record hashes, last snapshot/sequence/checksum, and last success time are stored in a separate qube-backup IndexedDB. Changing folders starts a new chain; reselecting the same folder preserves its checkpoint. Backups run while Qube is open.
- Cleanup requires confirmation, validates the latest retained snapshot/increment chain and every candidate file, and only deletes older verified files from the current chain. It keeps latest snapshot, later increments, other chains, and unrelated files. Missing/corrupted retained files block cleanup. A failed deletion may leave a partially cleaned older set; the retained chain is untouched.
- Chain replay is implemented and tested, including detection of missing/reordered/unrelated files. A restore/import UI is still a separate TODO.
- Validation: unit tests cover compressed replay, partial writes, checkpoint failure across midnight, changed/deleted records, concurrent updates during capture, daily snapshots, corruption, permissions, and cleanup. Isolated Brave Beta with FileSystemAccessAPI enabled passed real browser filesystem writes/read-back, structured-cloned folder-handle persistence, automatic commits, and restart recovery, using a temporary browser-owned test directory. User folder-picker interaction still needs verification.

- Per-record hashing/diff planning runs in a dedicated browser worker so 20,000-record comparisons do not block the dashboard. A separate isolated Brave test successfully planned a 20,000-record snapshot and one-record increment and replayed the chain.
- Final validation: 138 tests passed, Svelte check passed without warnings, production build passed.

## Recent dynamics visibility and initial coverage

- User verified folder backups; removed that verification checkpoint.
- Found a visibility loop: dynamic snapshots intentionally lacked confirmed publication dates, sorted below dated videos, and therefore never mounted to trigger detail fetching. Retain Bilibili module_author.pub_ts as a separate optional activityAt field; use it for sorting/tints only until confirmed publication metadata exists. Cards label this fallback “Posted”; never persist it as metadata.publishedAt. Full metadata refresh retains activityAt.
- First dynamics refresh previously saved only one recent page. Accounts without dynamicsBackfilledAt (or an empty head boundary) now traverse aggregate pages until an entire timestamped page is older than 24 hours, or the feed ends. Old head IDs do not truncate this initial catch-up. Persist dynamicsBackfilledAt only after completion; interruption/failure leaves it unset. Subsequent refreshes retain normal saved-head catch-up.
- Unknown post timestamps cannot establish time coverage. Use the newest timestamp on a page to avoid stopping at a single old/pinned entry.
- Successful automatic refresh stays quiet, but errors are now displayed so failed updates are actionable.
- Validation: 143 tests passed, Svelte checks and production build passed. New regressions cover undated recent-video ordering, timestamp preservation, multi-page first loads, existing one-page checkpoint repair, and interrupted backfill. User should reload and click Refresh updates to backfill recent uploads.

## Live dynamics timestamp diagnosis

- Read-only inspection in the user's Brave Beta dashboard confirmed module_author.pub_ts is a decimal string (for example "1794697207"), not a number. The five newest response videos were already persisted, unwatched, and from followed feeds, but had neither activityAt nor publishedAt. This explains their low queue position and the initial backfill failing to establish time coverage.
- Normalize digit-only timestamp strings as well as numeric timestamps, retaining integer/range validation. Regression uses the observed response shape; backfill stopping test now also uses string timestamps.
- Validation: 144 tests passed and Svelte check passed without warnings. Rebuild/reload and Refresh updates are needed to repair recent records through normal reconciliation; no database migration or direct record edits were performed. Live verification after reload remains in TODO.

## Bilibili API audit (2026-11-14)

- Tested authenticated GET responses in the user's Brave Beta Qube console with a temporary bundle of the actual request, normalizer, and signing functions. No application operations or database writes were invoked. Account identity matched at the beginning and end. Removed the temporary bundle after testing. Existing 144 automated tests also passed.
- `/x/web-interface/nav`: account parser accepted the live numeric mid and boolean isLogin; WBI keys from this response successfully signed creator-upload requests.
- `/x/web-interface/history/cursor`: two 30-row pages parsed, with 28/30 supported archive entries on the first and 30/30 on the second, zero invalid rows, and an advancing cursor. First-page supported rows all had view timestamps and CIDs. `ps=50` and `ps=100` each returned -400; keep 30. A separate `type=archive&ps=30` request returned 30 supported rows and an archive cursor, suggesting a useful replacement for type=all while only archive videos are modeled. Filtered older-page/end behavior still needs testing before changing persisted cursor semantics.
- `/x/relation/followings`: total 630; pages 1 and 2 returned 50 each without overlap; page 13 returned 30. All passed the actual parser. Requesting ps=100 still returned only 50. Keep ps=50. This sampled pagination; it did not fetch all 630 follows.
- `/x/polymer/web-dynamic/v1/feed/all`: six consecutive video pages returned 20 entries each. All 120 videos parsed with activity timestamps; page 2 was older than page 1 with no ID overlap. Page 6's newest activity was older than the 24-hour cutoff, satisfying the current initial-backfill stop rule. This was a read-only traversal, not a persisted refresh.
- `/x/web-interface/view`: accepted a single-part video, a six-part video with all durations, and a collaboration with two staff/creators. No second pagelist call is needed for these responses.
- `/x/space/wbi/arc/search`: signed requests accepted; a small creator returned 23/23 uploads; a larger creator returned two distinct 30-row pages, descending by publication, with total 3994. A ps=50 request returned 50 rows and page.ps=50. Current normalizer hardcodes 30; switching requires page-size-aware cursors or explicitly restarting old 30-row pagination, not blindly reusing stored page numbers.
- Samples establish compatibility for these responses, not all paid/deleted/restricted videos or concurrent feed edits. Deliberate invalid page-size probes were limited to one request each; no retries or large creator sweep.

### Audit recommendations (not implemented)

- Highest reliability priority: bound automatic dynamics work by pages/time. Missing timestamps or a disappeared saved boundary can still cause a long scan. On reaching the budget, retain incomplete coverage and offer continuation; never mark a partial refresh complete. Progress currently counts processed entries, not new videos.
- Give complete video details a freshness policy. Library.svelte and VideoCard.svelte skip all complete records indefinitely, so later added parts, changed durations, or removed collaborators are not discovered. Use a separate last-full-detail timestamp: partial dynamics/feed snapshots also update metadataFetchedAt, so that timestamp alone cannot measure full-detail freshness.
- Following-list cadence dominates quiet refresh cost. With 630 follows, each full following sync makes 13 list + 14 identity requests. One-page history and dynamics bring a quiet full refresh to 35 requests. Consider a slower following cadence while retaining five-minute history/dynamics and explicit full refresh. This is a proposed behavior change, not yet approved.
- Reuse WBI signing keys during a creator load (and refresh once on an appropriate signature failure) instead of requesting nav for every page. Do not conflate signing-key caching with account identity validation for personalized data.
- Consider 50-row creator pages, archive-only history after cursor compatibility checks, and coalescing genuinely adjacent identity checks. Preserve identity checks surrounding personalized requests; never optimize them away by caching the logged-in identity indefinitely.
- Keep aggregate dynamics for global discovery, creator uploads only for the selected feed, and lazy/deduplicated full details. These choices are appropriate. Request timeout and atomic checkpoint commits are useful existing safeguards. Stop currently waits for an in-flight request; propagate cancellation into fetch as a later improvement.

## Timestamp coverage, API efficiency, and operation UI (2026-11-14)

- Dynamics now uses account-status dynamicsStartAt/dynamicsEndAt for completed coverage. Fetch from the saved end to the run's start time; when coverage starts less than seven days ago, extend it backwards to at least seven days. Initial loads cover seven days. Feed-specific historical browsing remains on creator pages; this does not delete previously saved older videos.
- dynamicsUpdate holds an unfinished scan's mode, target/end timestamps, oldest observed activity, next offset, and seen offsets. Each page commits snapshots with that cursor; completed coverage advances only when the scan reaches its timestamp boundary or the API ends. dynamicsOlderOffset preserves the older continuation. No database-version migration: accounts without these coverage fields start a seven-day scan, ignoring old head-ID markers.
- Each dynamics run is limited to 50 pages / 60 seconds (checked between requests). A limit reports a resumable pause; Stop also retains committed continuation. Missing dates and repeated offsets fail without claiming coverage. The next refresh resumes unfinished work. An in-flight request still has the existing 15-second timeout.
- Automatic follow-list refresh uses a one-hour freshness check on the verified account; manual Refresh updates and Load followed feeds still refresh immediately. History/dynamics retain the five-minute schedule. Personalized identity checks remain intact. History stays at 30 with its existing cursor/filter semantics; archive-only history remains a possible separate improvement.
- New creator upload loads use 50 rows; page size is retained in the feed cursor. Existing cursors without pageSize continue at 30, so old page numbers cannot skip uploads. WBI keys are fetched once per multi-page creator operation rather than once per page.
- fullMetadataFetchedAt records complete details independently of partial snapshots. Visible/near-visible cards refresh full details after 24 hours, checking once per minute while mounted. Existing items without this field are rechecked lazily. Successful request deduplication lasts only while in flight; errors remain deduplicated until explicit retry. No bulk detail sweep.
- Sidebar sections use native collapsible disclosure triangles. New appears at the bottom and lists followed feeds whose videoCursor.nextPage is not null, including absent cursors, sorted by platform/name. It respects the sidebar's existing positive-unwatched switch. Completed histories remain in their normal priority sections.
- Per user correction: Library, Backup, and Bilibili operations are vertically stacked, non-collapsible rows below Qube. Active jobs appear beneath all operation rows, one job per row, including background sync, selected-feed loading, metadata, library reads, and backups. Long-load Stop controls live on their job rows; finished jobs disappear and errors remain actionable.
- Validation: 149 tests passed, Svelte check clean, production build passed. Isolated in-app browser fixture verified New includes unfinished/unopened feeds and excludes completed feeds, sidebar disclosure toggles, vertical operation rows without collapse controls, and active-job appearance/cleanup using a delayed signed-out test response. Real-library behavior after extension reload remains in TODO. No real library records were changed by preview tests.

## Unified section styling

- Section.svelte supplies the common horizontal, wrapping row for operation groups and title rows. section-stack composes these rows vertically. Applied to header operations, page titles, priority controls, search/status rows, category/feed controls, multiselect, and active jobs.
- main.css owns shared typography, spacing, input styling, dotted gray clickable underlines, and selected-button weight. Native button/input/link semantics remain intact; no wrapper is required for each control. Removed repeated selected-state utility strings and the smaller backup/job typography.
- User model: sections stack vertically, with horizontally aligned children (title, clickable, text, input). Titles differ by weight; peer text/controls share font size and line height. Operation sections remain non-collapsible; sidebar disclosures are retained.
- Validation: Svelte check and production build passed. Browser preview confirmed Backup title, plain text, and button all compute to 16px/24px, with dotted decoration on the clickable; screenshot reviewed. Behavior-only tests were not added for this presentation refactor.

## Stable header job column

- Active jobs now occupy the right third of the header, vertically stacked and right-aligned. The column is always reserved; its contents are positioned within the header height established by the left operation rows and scroll independently when necessary. This supersedes the earlier job-below-operations layout.
- Browser measurement confirmed the queue top and header height both stayed at 180px before and during a delayed test job. Svelte check and production build passed.

- Section controls, inputs, and plain text now share a smaller 14px font; operation headings remain 16px and title headings 18px. Direct text children share control-like padding, making the separate backup-folder span visually distinct from the Backup heading.

- Section spacing now belongs to parents: section rows have vertical padding and shared horizontal/vertical gaps; controls, inputs, and direct text children have no padding. Queue search, filters, and multiselect align to the same main-panel inset. This supersedes the preceding text/control padding convention. Category popovers likewise own their padding/gap.

- Wrapped section/control rows use a 4px vertical gap, versus the 8px gap between sections (plus section padding), preserving visible grouping when rows wrap.

- Priority filters use a 16px column gap and retain a 4px row gap. Shared text inputs have an 8px leading inset, an explicit exception to padding-free controls.

- Queue title row has 8px left and 12px bottom padding, using the shared Section component’s optional class prop.

- Shared text inputs now use only a dotted gray bottom border, retaining their 8px leading inset and native keyboard focus indicator.

## Bulk status clearing (2026-11-15)

Multiselect actions are Mark Watched, Watch Later, Ignore, and Unset Status. Unset Status uses the existing bulk update control to set state to unwatched; playback evidence is retained.

## Queue presentation cleanup — completed implementation (2026-11-16)

- Rendering contracts use ViewModel; integration-neutral projections retain View. Stateful interaction owners use Controller. Factory names match their returned types. Queue composition lives in presentation/queue/controller.svelte.ts.
- QueueViewModel exposes header directly. QueueHeaderViewModel contains ordered title/control-group sections; titleControls and separate search/status/selection fields and their forwarding getters are removed. Header builders live under presentation/queue/header/.
- CategoryControl owns editing/persistence. Pure categoryAction/categoryEditorGroups produce shared controls. The header owns one stable category controller and recomputes rendering descriptions through getters; rebuilding sections preserves unsaved input/editing state. CategoryViewModel, its contract, and CategoryButtons renderer are deleted.
- Action.svelte renders primary/secondary actions with hover/focus behavior and optional counts; Control and FilterButton both use it. Sidebar filters carry secondary actions on their ActionControl, not a duplicate FilterEntry.actions field.
- Priority controls are a separate row below the title. Category actions precede Unassigned and the flexible creation input/Save on the same row. Search, status and multiselect follow page-specific controls. Sticky header, lazy card construction and virtualization remain.
- 226 tests pass, including header section order, feed/category/all transitions, current search/status/count values and callbacks, and editing state retained across rebuilt header descriptions. Browser layout verification remains in TODO.
