- [ ] Verify reorganized automatic backup: incremental writes, daily snapshots, reconnect, and clearing older backups.
- [ ] Snapshot checkpoint 2: prepare and validate complete snapshots for restore, including record identities/references and preview counts; reject unsupported record formats.
- [ ] Snapshot checkpoint 3: implement atomic library replacement, stale-job/cross-tab protection, rollback and subscriber updates.
- [ ] Snapshot checkpoint 4: add standalone snapshot export/download, independent of automatic backup state.
- [ ] Snapshot checkpoint 5: add single-file restore with selection, validation preview, replacement confirmation and dashboard reinitialization.
- [ ] Snapshot checkpoint 6: add disconnected backup-folder recovery using chain replay and the shared restore path; connect only after success and begin a new chain without deleting old files.
- [ ] Snapshot checkpoint 7: verify fresh-install recovery, corruption/missing increments, cancellation, write failures, stale jobs and multiple dashboards; remove obsolete paths.

## Backlog

- [ ] Establish completed-part and replay semantics for multipart videos and implement automatic whole-video completion.
- [ ] Investigate YouTube and Nebula integrations separately.
- [ ] Investigate richer feed types and additional video formats.
- [ ] Investigate two-way history, feed, and playlist synchronization.
