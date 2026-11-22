import assert from "node:assert/strict";
import { test } from "node:test";
import { bilibiliSnapshotValidator } from "../../../../../integrations/bilibili/data/snapshot/validation.ts";
import { reconcileVideoSnapshot } from "../../../../../integrations/bilibili/data/reconciliation/video/snapshot.ts";
import { normalizeAccountStatus } from "../../../../../integrations/bilibili/data/models/account.ts";
import { createUploadsStatus } from "../../../../../integrations/bilibili/data/models/feed.ts";
import { snapshot } from "../../fixtures.ts";
import { createFeedStatus, feedKey } from "../../../../../src/data/models/feed.ts";
import { emptyLibrary } from "../../../../../src/data/library/collections.ts";
import { snapshotRecords } from "../../../../../src/data/snapshot/library/capture.ts";
import { createSnapshot } from "../../../../../src/data/snapshot/arithmetic/snapshot.ts";
import { prepareRestore } from "../../../../../src/data/snapshot/library/prepare.ts";

function records() {
    const item = reconcileVideoSnapshot(null, snapshot());
    return {
        ...emptyLibrary(),
        items: [item],
        feeds: item.metadata.creators.map((creator) => ({ ...creator, status: { ...createFeedStatus(), uploads: createUploadsStatus() } })),
        accounts: [{ identity: { integration: "bilibili", id: "account" }, metadata: { name: null }, status: normalizeAccountStatus({}) }],
    };
}
function prepare(library: ReturnType<typeof records>) {
    return prepareRestore(createSnapshot(snapshotRecords(library), "00000000-0000-0000-0000-000000000000", 1, 1234).file, [bilibiliSnapshotValidator]);
}

test("current Bilibili aggregates survive restore preparation with source state intact", () => {
    const library = records();
    library.items[0]!.status.state = "watch_later";
    library.items[0]!.status.playback.parts.removed = { latestPlayback: null, completedAt: 100, reportedCompletedAt: null };
    library.accounts[0]!.status.followings.feedIds = library.feeds.map((feed) => feedKey(feed.identity));
    const prepared = prepare(library);
    assert.deepEqual(prepared.records.items, library.items);
    assert.deepEqual(prepared.records.accounts, library.accounts);
    assert.deepEqual(prepared.records.feeds, library.feeds);
});

test("fresh accounts, feeds without upload history, and partial video metadata are accepted without defaulting", () => {
    const library = records();
    const input = snapshot();
    input.partsComplete = false;
    input.parts = [];
    library.items[0] = reconcileVideoSnapshot(null, input);
    const source = snapshotRecords(library);
    source.find((record) => record.collection === "accountRecords")!.value = { ...library.accounts[0], status: {} };
    source.find((record) => record.collection === "feedRecords")!.value = { ...library.feeds[0], status: createFeedStatus() };
    const prepared = prepareRestore(createSnapshot(source, "00000000-0000-0000-0000-000000000000", 1, 100).file, [bilibiliSnapshotValidator]);
    assert.deepEqual(prepared.records.accounts[0]!.status, {});
    assert.equal("uploads" in prepared.records.feeds[0]!.status, false);
});

test("Bilibili restore rejects malformed source fields and broken references", () => {
    const cases: [(library: ReturnType<typeof records>) => void, RegExp][] = [
        [
            (library) => {
                library.items[0]!.metadata.parts.entries[0]!.durationSeconds = -1;
            },
            /video record/,
        ],
        [
            (library) => {
                library.items[0]!.metadata.parts.entries.push(library.items[0]!.metadata.parts.entries[0]!);
            },
            /Duplicate Bilibili part/,
        ],
        [
            (library) => {
                library.feeds = [];
            },
            /Missing Bilibili creator/,
        ],
        [
            (library) => {
                library.accounts[0]!.status.followings.feedIds = ["unknown"];
            },
            /Missing Bilibili followed feed/,
        ],
        [
            (library) => {
                library.feeds[0]!.status.uploads.history = { pageSize: 0, nextPage: 1, total: 10, seenIds: [] };
            },
            /feed status/,
        ],
        [
            (library) => {
                library.accounts[0]!.status.history.pages = -1;
            },
            /account status/,
        ],
        [
            (library) => {
                library.accounts[0]!.status.dynamics.coverage = { startAt: 200, endAt: 100, olderOffset: null };
            },
            /coverage/,
        ],
    ];
    for (const [mutate, pattern] of cases) {
        const library = records();
        mutate(library);
        assert.throws(() => prepare(library), pattern);
    }
});
