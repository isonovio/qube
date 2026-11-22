import { testWriter } from "../../library/fixtures.ts";
import { testLibrary } from "../../library/fixtures.ts";
import { prepare } from "../../../../../src/app/services/backup/planning/prepare.ts";
import { feedKey } from "../../../../../src/data/models/feed.ts";
import { itemKey } from "../../../../../src/data/models/item.ts";
import "fake-indexeddb/auto";
import assert from "node:assert/strict";
import { test } from "node:test";
import { deleteDB } from "idb";
import { openLibrary } from "../../../../../src/data/storage/indexeddb/open.ts";
import { createStorage } from "../../../../../src/data/storage/indexeddb/storage.ts";
import { snapshotRecords } from "../../../../../src/data/snapshot/library/capture.ts";
import { collections, recordKey } from "../../../../../src/data/snapshot/models/record.ts";
import { decodeSnapshot, encodeSnapshot } from "../../../../../src/data/snapshot/format/codec.ts";
import { prepareSnapshot } from "../../../../../src/app/services/backup/planning/snapshot.ts";
import { replayChain } from "../../../../../src/data/snapshot/arithmetic/replay.ts";
import { saveVideoSnapshot } from "../../../../../integrations/bilibili/data/updates/item.ts";
import { setItemState } from "../../../../../src/data/library/updates/item.ts";
import { snapshot } from "../../../../integrations/bilibili/fixtures.ts";
test("consistent capture retains all domain collections and integration fields through compressed replay", async (context) => {
    const name = `qube-capture-${crypto.randomUUID()}`;
    const db = await openLibrary(name);
    context.after(async () => {
        db.close();
        await deleteDB(name);
    });
    const storage = createStorage(db);
    const video = await saveVideoSnapshot(await testLibrary(storage), snapshot());
    await setItemState(testWriter(storage), itemKey(video.identity), "watch_later");
    await storage.write(async (access) => {
        await access.saveCategory({ id: "category", name: "Category" });
        const feed = (await access.loadFeed(feedKey(video.metadata.creators[0]!.identity)))!;
        await access.saveFeed({
            ...feed,
            status: {
                metadataFetchedAt: null,
                followed: true,
                priority: 3,
                categoryId: "category",
            },
        });
        const identity = { integration: "bilibili", id: "42" };
        await access.saveAccountRecord({
            identity,
            metadata: { name: "Account" },
            status: {
                revision: 9,
                ...{
                    custom: ["retained"],
                    history: {
                        latestViewedAt: null,
                        cursor: { max: 123 },
                        seenCursors: [],
                        pages: 0,
                        stopReason: "",
                    },
                },
            },
        });
    });
    const captured = snapshotRecords(await storage.snapshot());
    assert.deepEqual(
        new Set(captured.map((record) => record.collection)),
        new Set(
            collections.filter(
                (collection) =>
                    collection !== "items" &&
                    collection !== "itemStatuses" &&
                    collection !== "feeds" &&
                    collection !== "feedStatuses" &&
                    collection !== "accounts" &&
                    collection !== "accountStatuses",
            ),
        ),
    );
    const prepared = prepareSnapshot(captured, null, crypto.randomUUID(), Date.now())!;
    const recovered = replayChain([await decodeSnapshot(await encodeSnapshot(prepared.file))]);
    assert.deepEqual(recovered, captured);
    const byKey = new Map(recovered.map((record) => [recordKey(record), record.value]));
    assert.deepEqual(byKey.get(recordKey({ collection: "itemRecords", id: itemKey(video.identity) })), { ...video, status: { ...video.status, state: "watch_later" } });
    assert.equal(
        captured.some((record) => (record.collection as string) === "itemFeeds"),
        false,
    );
});
test("a version-one backup chain can continue with aggregate item records and replay without duplicate legacy records", async () => {
    const { checksum } = await import("../../../../../src/data/snapshot/format/checksum.ts");
    const chain = crypto.randomUUID();
    const old = prepareSnapshot(
        [
            { collection: "items", id: "old-key", value: { id: "old-key" } },
            { collection: "itemStatuses", id: "old-key", value: { itemId: "old-key", state: "watched" } },
        ],
        null,
        chain,
        1000,
    )!;
    old.file.payload.version = 1;
    old.file.checksum = checksum(old.file.payload);
    old.checkpoint.checksum = old.file.checksum;
    const records = [{ collection: "itemRecords" as const, id: "new-key", value: { identity: { integration: "example", id: "one" }, metadata: {}, status: { state: "watched" } } }];
    const next = prepare({
        kind: "increment",
        records,
        deleted: old.file.payload.records.map(recordKey).filter((key) => !records.some((record) => recordKey(record) === key)),
        previous: old.checkpoint,
        chainId: chain,
        now: 1001,
    })!;
    assert.equal(next.file.payload.version, 6);
    assert.equal(next.file.payload.kind, "increment");
    assert.deepEqual(replayChain([await decodeSnapshot(await encodeSnapshot(old.file)), await decodeSnapshot(await encodeSnapshot(next.file))]), records);
});
test("version-two feed backups continue with aggregate feed records and no legacy duplicates", async () => {
    const { checksum } = await import("../../../../../src/data/snapshot/format/checksum.ts");
    const chain = crypto.randomUUID();
    const old = prepareSnapshot(
        [
            { collection: "feeds", id: "old-feed", value: { feed: { id: "old-feed" }, fetchedAt: 100 } },
            { collection: "feedStatuses", id: "old-feed", value: { followed: true, priority: 2, categoryId: null } },
        ],
        null,
        chain,
        1000,
    )!;
    old.file.payload.version = 2;
    old.file.checksum = checksum(old.file.payload);
    old.checkpoint.checksum = old.file.checksum;
    const records = [
        {
            collection: "feedRecords" as const,
            id: '["example","one"]',
            value: { identity: { integration: "example", id: "one" }, metadata: { name: "Creator" }, status: { followed: true, priority: 2, categoryId: null } },
        },
    ];
    const next = prepare({
        kind: "increment",
        records,
        deleted: old.file.payload.records.map(recordKey).filter((key) => !records.some((record) => recordKey(record) === key)),
        previous: old.checkpoint,
        chainId: chain,
        now: 1001,
    })!;
    assert.equal(next.file.payload.version, 6);
    assert.equal(next.file.payload.deleted.length, 2);
    assert.deepEqual(replayChain([await decodeSnapshot(await encodeSnapshot(old.file)), await decodeSnapshot(await encodeSnapshot(next.file))]), records);
});
test("version-three backup chains continue with aggregate accounts without legacy duplicates", async () => {
    const { checksum } = await import("../../../../../src/data/snapshot/format/checksum.ts");
    const chain = crypto.randomUUID();
    const id = '["bilibili","1"]';
    const status = {
        revision: 4,
        history: {
            latestViewedAt: null,
            cursor: { max: 10 },
            seenCursors: [],
            pages: 0,
            stopReason: "",
        },
        followings: {
            feedIds: [],
            fetchedAt: null,
        },
        dynamics: {
            coverage: null,
            pending: null,
        },
    };
    const old = prepareSnapshot(
        [
            { collection: "accounts", id, value: { integration: "bilibili", accountId: "1", metadata: { name: "One" } } },
            { collection: "accountStatuses", id, value: { integration: "bilibili", accountId: "1", approvedAt: 1, ...status } },
        ],
        null,
        chain,
        1000,
    )!;
    old.file.payload.version = 3;
    old.file.checksum = checksum(old.file.payload);
    old.checkpoint.checksum = old.file.checksum;
    const records = [{ collection: "accountRecords" as const, id, value: { identity: { integration: "bilibili", id: "1" }, metadata: { name: "One" }, status } }];
    const next = prepare({
        kind: "increment",
        records,
        deleted: old.file.payload.records.map(recordKey).filter((key) => !records.some((record) => recordKey(record) === key)),
        previous: old.checkpoint,
        chainId: chain,
        now: 1001,
    })!;
    assert.equal(next.file.payload.version, 6);
    assert.equal(next.file.payload.deleted.length, 2);
    assert.deepEqual(replayChain([await decodeSnapshot(await encodeSnapshot(old.file)), await decodeSnapshot(await encodeSnapshot(next.file))]), records);
});
test("version-four feed backups can continue after freshness moves into status", async () => {
    const { checksum } = await import("../../../../../src/data/snapshot/format/checksum.ts");
    const chain = crypto.randomUUID();
    const feed = { identity: { integration: "example", id: "one" }, metadata: { name: "Creator", fetchedAt: 100 }, status: { followed: true, priority: 2, categoryId: null } };
    const old = prepareSnapshot([{ collection: "feedRecords", id: feedKey(feed.identity), value: feed }], null, chain, 1000)!;
    old.file.payload.version = 4;
    old.file.checksum = checksum(old.file.payload);
    old.checkpoint.checksum = old.file.checksum;
    const records = [
        { collection: "feedRecords" as const, id: feedKey(feed.identity), value: { ...feed, metadata: { name: "Creator" }, status: { ...feed.status, metadataFetchedAt: 100 } } },
    ];
    const next = prepare({
        kind: "increment",
        records,
        deleted: old.file.payload.records.map(recordKey).filter((key) => !records.some((record) => recordKey(record) === key)),
        previous: old.checkpoint,
        chainId: chain,
        now: 1001,
    })!;
    assert.equal(next.file.payload.version, 6);
    assert.deepEqual(replayChain([await decodeSnapshot(await encodeSnapshot(old.file)), await decodeSnapshot(await encodeSnapshot(next.file))]), records);
});
