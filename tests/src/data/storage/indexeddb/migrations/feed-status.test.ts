import "fake-indexeddb/auto";
import assert from "node:assert/strict";
import { test } from "node:test";
import { openDB, deleteDB } from "idb";
import { openLibrary } from "../../../../../../src/data/storage/indexeddb/open.ts";
import { feedKey } from "../../../../../../src/data/models/feed.ts";

async function previousDatabase(name: string, version: number, corrupt = false) {
    const db = await openDB(name, version, {
        upgrade(db) {
            for (const store of ["itemRecords", "feedRecords", "accountRecords", "categories", "itemFeeds"]) db.createObjectStore(store);
            if (version === 10) db.createObjectStore("metadata");
        },
    });
    const record = {
        identity: { integration: "example", id: "one" },
        metadata: { name: "Creator", url: "https://example.com", thumbnailUrl: null, fetchedAt: 123, extra: { retained: true } },
        status: { followed: true, priority: 3, categoryId: "coding", videoCursor: { nextPage: 5 }, custom: [1, 2] },
    };
    await db.put("feedRecords", record, feedKey(record.identity));
    if (corrupt) await db.put("feedRecords", { ...record, metadata: { ...record.metadata, fetchedAt: "invalid" } }, "z");
    if (version === 10) await db.put("metadata", 42, "revision");
    db.close();
    return record;
}

for (const version of [9, 10]) {
    test(`version ${version} moves feed freshness to status and preserves integration extensions`, async () => {
        const name = `feed-status-${crypto.randomUUID()}`;
        const original = await previousDatabase(name, version);
        const db = await openLibrary(name);
        try {
            const { fetchedAt, ...metadata } = original.metadata;
            assert.equal(db.version, 12);
            assert.deepEqual(await db.get("feedRecords", feedKey(original.identity)), { ...original, metadata, status: { ...original.status, metadataFetchedAt: fetchedAt } });
            assert.equal(await db.get("metadata", "revision"), version === 10 ? 42 : undefined);
        } finally {
            db.close();
            await deleteDB(name);
        }
    });
}

test("a failed freshness migration rolls back earlier record writes and the database version", async () => {
    const name = `feed-status-rollback-${crypto.randomUUID()}`;
    const original = await previousDatabase(name, 10, true);
    await assert.rejects(openLibrary(name), /migration failed/);
    const db = await openDB(name);
    try {
        assert.equal(db.version, 10);
        assert.deepEqual(await db.get("feedRecords", feedKey(original.identity)), original);
        assert.equal(await db.get("metadata", "revision"), 42);
    } finally {
        db.close();
        await deleteDB(name);
    }
});
