## Cleanup

Steps from the repository audit, in order. One reviewable checkpoint each.

- [ ] Verify in Brave after the backup service change: an edit is backed up about a second later; Choose folder, Disconnect and Clear older backups still work; a second dashboard tab does not write a duplicate file
- [ ] Verify in Brave after the Bilibili control methods: each of the five header buttons and the three feed-page buttons starts its own load; Stop appears for Refresh updates, Load all history, Load followed feeds and Load all videos only
- [ ] Verify in Brave after the collection descriptor: an edit shows up in a second dashboard tab without a reload; an edit still produces a backup file; restoring a backup replaces the library and asks for a reload
- [ ] Add tooling
    - [ ] Replace the two regex boundary tests (core in `boundaries.test.ts`, Bilibili in `runtime.test.ts`) with lint or dependency-cruiser rules
    - [ ] Consider type-aware lint rules: on source they report 46 `unbound-method` (expected with factories, so that rule would be off) and about 20 others (`require-await`, unsafe member access, template expressions); no floating promises
- [ ] Last loose callbacks: `createLibrary(collections, ready, storage)` and the `HeaderContext` getters (the header could read a queue-state object once selection reset no longer has to be called by hand)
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
