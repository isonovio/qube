- [ ] Bilibili plan step 2 — finish API/data boundaries: history conversion produces a snapshot plus incoming playback evidence; data reconciles history and snapshots through named pure functions; separate access factories from transaction updates; data accesses accept account identities and domain update inputs rather than session or transport objects.
- [ ] Bilibili plan step 3 — clarify app ownership: consolidate thin control wrappers with their owning controls, separate persisted refresh state from scheduling policy, and give timers and cancellation one lifecycle owner.
- [ ] Bilibili plan step 4 — review structured persisted models: account followings/history/dynamics state, feed upload synchronization state, coherent video field groups, and creator identity alignment with the Identity/Metadata/Status/Record pattern.
- [ ] Bilibili plan step 5 — implement the agreed model shapes with database migration and older-backup handling; test preservation of cursors, playback evidence, user choices, and integration-specific fields.
- [ ] Bilibili plan step 6 — verify the complete refactor and migrations in Brave; remove migration compatibility only after explicit reload/behavior confirmation.
- [ ] Verify the Bilibili restructuring in Brave: account confirmation, manual/periodic refresh, history/followings/dynamics loading, per-feed loading, metadata enrichment, and stop/error reporting.
- [ ] Verify the UI cleanup in Brave: Chinese input confirmation does not submit, secondary-action popovers stay visible near sidebar edges and support keyboard/Escape dismissal, card selection and status colors remain correct, and virtualized scrolling/resizing and header spacing are preserved.
- [ ] Verify the generalized queue header in Brave: separate priority row, category secondary actions through the disclosure popover, creation/rename/removal, search/status/multiselect controls, sticky layout and virtualized scrolling.
- [ ] Verify unified filters in Brave: All/followed feed scope, priority/category/feed pages and headers, category rename/remove/create, optional counts, exact search and status counts, multiselect targets, and sidebar collapse/show-all behavior.
- [ ] Verify the app structure refactor in Brave: queue header/search/status filters, sidebar counts and ordering, category edits, feed selection and automatic loading, visible-item metadata, multiselect, backup controls, and refresh progress.
- [ ] Verify the restructured backup flow in Brave: increments after edits, restart/daily snapshots, retry after reconnect, and clearing backups older than the latest snapshot.
- [ ] Verify the version-12 storage cleanup after reloading: retained items, creator membership, feed preferences/cursors and accounts; itemFeeds and the publishedAt index removed.
- [ ] Verify method-based item playback views and the version-11 feed freshness migration after reloading: retained playback/statuses, feed preferences/cursors, stale-metadata protection, and continued backups. Remove the freshness migration only after confirmation.
- [ ] Verify committed-delta library/backup flow in Brave after reloading: item/status/category changes update immediately, other dashboards stay synchronized, incremental backups continue, reopening creates a recovery snapshot, and existing records survive the version-10 upgrade.
- [ ] Verify the item/feed/account-record migrations in Brave after reloading: retained counts, item statuses, feed priorities/categories/follows/loading cursors, known accounts and their history/dynamics cursors, circular feed-header thumbnails, shared-card playback, and continued backups; remove version-6/7/8 migrations only after confirmation.
- [ ] Verify thumbnail status colors: watched blue, watch later green, unset black, ignored gray; selected status buttons have matching backgrounds and white icons, including on hover.
- [ ] Verify sidebar filter-group counts and their updates when toggling Show all filters.
- [ ] Verify the queue header and Show all filters remain visible while their panels scroll.
- [ ] Verify the data/app/UI refactor and app-owned library projections in Brave Beta after reloading: feed/category panels, in-memory query results and status counts, status changes, refresh/history/feed loading, account confirmation, Stop, periodic refresh, and backup folder actions.
- [ ] Verify seven-day dynamics coverage/resume, API refresh changes, New sidebar, and unified sections and stable right-aligned header jobs in Brave Beta after reloading.
- [ ] Add manual export and restore UI for Qube snapshots and incremental backup chains.

## Backlog

- [ ] Audit the repository for third-party packages that could simplify code and improve maintainability, including a validation library for runtime schemas and backup validation.
- [ ] Establish completed-part and replay semantics for multipart videos and implement automatic whole-video completion.
- [ ] Investigate YouTube and Nebula integrations separately.
- [ ] Investigate richer feed types and additional video formats.
- [ ] Investigate two-way history, feed, and playlist synchronization.
