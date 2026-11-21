import "fake-indexeddb/auto";
import assert from "node:assert/strict";
import { test } from "node:test";
import { openDB, deleteDB } from "idb";
import { bilibiliRecordMigration } from "../../../../../integrations/bilibili/data/migrations/records.ts";
import { openLibrary } from "../../../../../src/data/storage/indexeddb/open.ts";
import { checksum } from "../../../../../src/data/backup/format/checksum.ts";
import { decodeBackup, encodeBackup } from "../../../../../src/data/backup/format/codec.ts";
import { prepareSnapshot } from "../../../../../src/data/backup/planning/snapshot.ts";
import { replayBackups } from "../../../../../src/data/backup/replay.ts";
import type { BackupFile } from "../../../../../src/data/backup/models/file.ts";
import type { BackupRecord } from "../../../../../src/data/backup/models/record.ts";

const migrations = [bilibiliRecordMigration];
const key = (id: string) => JSON.stringify(["bilibili", id]);
function legacyRecords() {
    const creator = { id: key("10"), mid: "10", type: "bilibili_up", metadata: { name: "Creator", url: "https://space.bilibili.com/10", thumbnailUrl: null }, custom: "creator" };
    const evidence = { viewedAt: 3000, positionSeconds: 60, durationSeconds: 60, completionReported: true, reportedPart: 1, custom: "evidence" };
    const item = {
        identity: { integration: "bilibili", id: "BVone" },
        metadata: {
            url: "https://www.bilibili.com/video/BVone",
            title: "Video",
            thumbnailUrl: null,
            publishedAt: 500,
            creators: [creator],
            firstSeenAt: 1000,
            metadataFetchedAt: 2000,
            fullMetadataFetchedAt: 2000,
            activityAt: 1500,
            partsComplete: true,
            custom: "metadata",
            parts: [
                { identifier: "101", position: 1, title: "Part", durationSeconds: 60, active: true, firstSeenAt: 1000, lastSeenAt: 2000, contentChangedAt: 1800, custom: "part" },
            ],
        },
        status: {
            state: "watch_later" as const,
            knownPartIds: ["101", "retired"],
            custom: "status",
            parts: { "101": { latestPlayback: evidence, completedAt: 3000, custom: "progress" } },
            unattributedPlayback: { ...evidence, completionVerified: false },
        },
    };
    const feed = {
        identity: { integration: "bilibili", id: "10" },
        metadata: creator.metadata,
        status: {
            metadataFetchedAt: 2000,
            followed: true,
            priority: 3,
            categoryId: "work",
            videosRevision: 7,
            videosFetchedAt: 2500,
            videoHeadIds: [key("BVone")],
            videoCursor: { nextPage: 4, total: 125, seenIds: [key("BVone")], custom: "cursor" },
            custom: "feed",
        },
    };
    const account = {
        identity: { integration: "bilibili", id: "1" },
        metadata: { name: "Me" },
        status: {
            revision: 8,
            followedFeedIds: [key("10")],
            followingsFetchedAt: 2000,
            historyLatestViewedAt: 3000,
            historyCursor: { max: 42, viewAt: 1000, business: "archive" },
            historySeenCursors: ["seen"],
            historyPages: 4,
            historyStopReason: "stopped",
            dynamicsStartAt: 100,
            dynamicsEndAt: 500,
            dynamicsOlderOffset: "older",
            dynamicsUpdate: { mode: "recent", endAt: 600, targetAt: 500, oldestAt: 550, offset: "next", seenOffsets: ["next"] },
            custom: "account",
        },
    };
    return { item, feed, account };
}
async function legacyDatabase(name: string) {
    const db = await openDB(name, 12, {
        upgrade(db) {
            for (const store of ["metadata", "itemRecords", "feedRecords", "accountRecords", "categories"]) db.createObjectStore(store);
        },
    });
    const records = legacyRecords();
    await db.put("metadata", 17, "revision");
    await db.put("itemRecords", records.item, key("BVone"));
    await db.put("feedRecords", records.feed, key("10"));
    await db.put("accountRecords", records.account, key("1"));
    const other = { identity: { integration: "other", id: "one" }, metadata: { custom: true }, status: { state: "ignored" } };
    await db.put("itemRecords", other, JSON.stringify(["other", "one"]));
    db.close();
    return { records, other };
}

test("version twelve records migrate once with cursors, playback, choices and extensions intact", async () => {
    const name = `structured-${crypto.randomUUID()}`;
    const { records, other } = await legacyDatabase(name);
    let db = await openLibrary(name, migrations);
    try {
        assert.equal(db.version, 13);
        const item = await db.get("itemRecords", key("BVone"));
        const migrated = bilibiliRecordMigration.item(records.item);
        assert.deepEqual(item, migrated);
        const metadata = migrated.metadata as any;
        const status = migrated.status as any;
        assert.deepEqual(metadata.observation, { firstSeenAt: 1000, fetchedAt: 2000, completeFetchedAt: 2000 });
        assert.deepEqual(metadata.parts.entries[0], {
            cid: "101",
            position: 1,
            title: "Part",
            durationSeconds: 60,
            custom: "part",
            observation: { active: true, firstSeenAt: 1000, lastSeenAt: 2000, contentChangedAt: 1800 },
        });
        assert.deepEqual(metadata.creators[0], { identity: { integration: "bilibili", id: "10" }, metadata: records.feed.metadata, custom: "creator" });
        assert.equal(metadata.custom, "metadata");
        assert.equal(status.state, "watch_later");
        assert.deepEqual(status.knownPartIds, ["101", "retired"]);
        assert.deepEqual(status.playback.parts["101"], { ...records.item.status.parts["101"], reportedCompletedAt: null });
        assert.equal("completionVerified" in status.playback.parts["101"].latestPlayback, false);
        assert.equal(status.playback.unattributed.completionVerified, false);
        const feed = (await db.get("feedRecords", key("10")))!.status as any;
        assert.deepEqual(feed.uploads, { revision: 7, fetchedAt: 2500, headIds: [key("BVone")], history: { ...records.feed.status.videoCursor, pageSize: 30 } });
        assert.equal(feed.priority, 3);
        assert.equal(feed.categoryId, "work");
        assert.equal(feed.followed, true);
        assert.equal(feed.custom, "feed");
        const account = (await db.get("accountRecords", key("1")))!.status as any;
        assert.deepEqual(account.dynamics, { coverage: { startAt: 100, endAt: 500, olderOffset: "older" }, pending: records.account.status.dynamicsUpdate });
        assert.deepEqual(account.history, { latestViewedAt: 3000, cursor: records.account.status.historyCursor, seenCursors: ["seen"], pages: 4, stopReason: "stopped" });
        assert.deepEqual(account.followings, { feedIds: [key("10")], fetchedAt: 2000 });
        assert.equal(account.revision, 8);
        assert.equal(account.custom, "account");
        assert.deepEqual(await db.get("itemRecords", JSON.stringify(["other", "one"])), other);
        assert.equal(await db.get("metadata", "revision"), 18);
        assert.equal(await db.get("metadata", "integration:bilibili:records"), 1);
        db.close();
        db = await openLibrary(name, migrations);
        assert.equal(await db.get("metadata", "revision"), 18);
        assert.deepEqual(await db.get("itemRecords", key("BVone")), item);
    } finally {
        db.close();
        await deleteDB(name);
    }
});

test("failed record migration rolls back all records and its marker and can be retried", async () => {
    const name = `rollback-${crypto.randomUUID()}`;
    const { records } = await legacyDatabase(name);
    let raw = await openDB(name);
    await raw.put("accountRecords", { ...records.account, status: { ...records.account.status, dynamicsEndAt: undefined } }, key("1"));
    raw.close();
    await assert.rejects(openLibrary(name, migrations), /Incomplete dynamics coverage/);
    raw = await openDB(name);
    assert.deepEqual(await raw.get("itemRecords", key("BVone")), records.item);
    assert.deepEqual(await raw.get("feedRecords", key("10")), records.feed);
    assert.equal(await raw.get("metadata", "integration:bilibili:records"), undefined);
    assert.equal(await raw.get("metadata", "revision"), 17);
    await raw.put("accountRecords", records.account, key("1"));
    raw.close();
    const db = await openLibrary(name, migrations);
    assert.equal(await db.get("metadata", "revision"), 18);
    db.close();
    await deleteDB(name);
});

test("structured migration is idempotent and initializes untouched accounts and feeds", () => {
    const { item, feed, account } = legacyRecords();
    for (const [convert, value] of [
        [bilibiliRecordMigration.item, item],
        [bilibiliRecordMigration.feed, feed],
        [bilibiliRecordMigration.account, account],
    ] as const) {
        const first = convert(value as never);
        assert.deepEqual(convert(first as never), first);
    }
    const empty = bilibiliRecordMigration.account({ ...account, status: {} }).status as any;
    assert.deepEqual(empty.dynamics, { coverage: null, pending: null });
    assert.equal(empty.history.cursor, null);
    const basic = bilibiliRecordMigration.feed({ ...feed, status: { metadataFetchedAt: null, followed: false, priority: null, categoryId: null } }).status as any;
    assert.deepEqual(basic.uploads, { revision: 0, fetchedAt: null, headIds: null, history: null });
});

test("old checksummed backups normalize only after replay and can continue with version six", async () => {
    const { item, feed, account } = legacyRecords();
    const records: BackupRecord[] = [
        { collection: "itemRecords", id: key("BVone"), value: item },
        { collection: "feedRecords", id: key("10"), value: feed },
        { collection: "accountRecords", id: key("1"), value: account },
    ];
    const plan = prepareSnapshot(records, null, crypto.randomUUID(), 10000)!;
    const payload = { ...plan.file.payload, version: 5 as const };
    const old: BackupFile = { payload, checksum: checksum(payload) };
    const original = structuredClone(old);
    const restored = replayBackups([await decodeBackup(await encodeBackup(old))], migrations);
    assert.deepEqual(restored[0]!.value, bilibiliRecordMigration.item(item));
    assert.deepEqual(old, original);
    const nextPayload = {
        ...payload,
        version: 6 as const,
        kind: "increment" as const,
        sequence: 2,
        previousChecksum: old.checksum,
        records: [
            {
                collection: "itemRecords" as const,
                id: key("BVone"),
                value: { ...bilibiliRecordMigration.item(item), status: { ...bilibiliRecordMigration.item(item).status, state: "watched" as const } },
            },
        ],
    };
    const next = { payload: nextPayload, checksum: checksum(nextPayload) };
    const replayed = replayBackups([old, await decodeBackup(await encodeBackup(next))], migrations);
    assert.equal((replayed[0]!.value as any).status.state, "watched");
    assert.deepEqual(replayed[1]!.value, bilibiliRecordMigration.feed(feed));
    assert.equal(plan.file.payload.version, 6);
    assert.throws(() => replayBackups([{ ...old, checksum: "corrupt" }], migrations), /checksum/);
});
