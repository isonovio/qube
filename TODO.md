## Cleanup

Steps from the repository audit, in order. One reviewable checkpoint each.

- [ ] Verify in Brave after the last typed states: Refresh shows "Loading…" and re-enables; multiselect bulk actions apply and report a failure; the queue shows a library load error and clears it after a successful refresh
- [ ] Verify in Brave after the injected objects: cards mark, select and retry details; creator names on cards open their feed page; sidebar filters and category editing work; opening a feed page still triggers its refresh
- [ ] Verify in Brave after the presentation split: the sidebar shows the same groups and counts with Show all filters on and off; the Backup group shows the same controls connected and disconnected; multiselect controls behave as before
- [ ] Add tooling
    - [ ] Replace the two regex boundary tests (core in `boundaries.test.ts`, Bilibili in `runtime.test.ts`) with lint or dependency-cruiser rules
    - [ ] Consider type-aware lint rules: on source they report 46 `unbound-method` (expected with factories, so that rule would be off) and about 20 others (`require-await`, unsafe member access, template expressions); no floating promises
- [ ] Direct tests for the backup service loop and the library service, now that the connection and jobs are injected (the backup loop still reaches for `navigator.locks`, its IndexedDB state and the planner worker directly)
- [ ] Last loose callbacks: `createLibrary(collections, ready, storage)` and the `HeaderContext` getters (the header could read a queue-state object once selection reset no longer has to be called by hand)
- [ ] One level of logic per function, remaining: `prepareRestore` (per-collection parsing versus cross-record checks), the `startBackups` run loop, `reconcileVideoStatus`; `normalizeDynamics` and `normalizeHistory` are handled with the API boundary step
- [ ] Unify the Bilibili API boundary
    - [ ] Zod schemas for dynamics, creator uploads and account; one envelope and error-code helper
    - [ ] Shared field schemas and helpers: BVID, MID, image URL, Unix seconds, video URL
    - [ ] One optimistic-revision convention for account and feed-upload writes
    - [ ] Required `pageSize` with one default; remove the status casts in `updates/followings.ts`
- [ ] Split `refreshDynamics` into pure planning and advance functions plus a fetch loop; share one account-stability guard across history, dynamics and followings
- [ ] Bilibili control: separate methods instead of `load(mode)`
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
