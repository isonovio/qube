## Cleanup

Steps from the repository audit, in order. One reviewable checkpoint each.

- [ ] Verify in Brave after the backup service change: an edit is backed up about a second later; Choose folder, Disconnect and Clear older backups still work; a second dashboard tab does not write a duplicate file
- [ ] Verify in Brave after the Bilibili control methods: each of the five header buttons and the three feed-page buttons starts its own load; Stop appears for Refresh updates, Load all history, Load followed feeds and Load all videos only
- [ ] Verify in Brave after the collection descriptor: an edit shows up in a second dashboard tab without a reload; an edit still produces a backup file; restoring a backup replaces the library and asks for a reload
- [ ] Verify in Brave after the queue pages change: the open page is highlighted in the sidebar for All, a priority, a category and a feed; removing the open category lands on Unassigned; changing page resets the selection and the scroll position
- [ ] Verify in Brave after the queue state extraction: turning on Multiselect and then changing page, typing in search or picking a status leaves multiselect off; a bulk action still applies to the selected cards; a feed name on a card opens that feed's page
- [ ] Add tooling
    - [ ] Replace the two regex boundary tests (core in `boundaries.test.ts`, Bilibili in `runtime.test.ts`) with lint or dependency-cruiser rules
    - [ ] Consider type-aware lint rules: on source they report 46 `unbound-method` (expected with factories, so that rule would be off) and about 20 others (`require-await`, unsafe member access, template expressions); no floating promises
- [ ] Remove comments down to the absolute minimum, as the code was before the audit: source comment lines went from 2 at `a29eb87` to 48; keep one only where the purpose cannot be seen from the code

## Backlog

- [ ] Investigate YouTube and Nebula integrations separately.
- [ ] Investigate richer feed types and additional video formats.
- [ ] Investigate two-way history, feed, and playlist synchronization.
- [ ] Investigate video player with bullet comment support
    - [ ] treating YouTube comments with a timestamp as bullet comments
