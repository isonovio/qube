## Cleanup

Steps from the repository audit, in order. One reviewable checkpoint each.

- [ ] Verify in Brave after the backup service change: an edit is backed up about a second later; Choose folder, Disconnect and Clear older backups still work; a second dashboard tab does not write a duplicate file
- [ ] Add tooling
    - [ ] Replace the two regex boundary tests (core in `boundaries.test.ts`, Bilibili in `runtime.test.ts`) with lint or dependency-cruiser rules
    - [ ] Consider type-aware lint rules: on source they report 46 `unbound-method` (expected with factories, so that rule would be off) and about 20 others (`require-await`, unsafe member access, template expressions); no floating promises
- [ ] Last loose callbacks: `createLibrary(collections, ready, storage)` and the `HeaderContext` getters (the header could read a queue-state object once selection reset no longer has to be called by hand)
- [ ] One level of logic per function, remaining: `prepareRestore` (per-collection parsing versus cross-record checks) and `reconcileVideoStatus`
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
