import "fake-indexeddb/auto";
import assert from "node:assert/strict";
import { test } from "node:test";
import { deleteDB } from "idb";
import { openLibrary } from "../../../../../../src/data/storage/indexeddb/open.ts";
import type { RecordMigration } from "../../../../../../src/data/library/record-migration.ts";

const migration: RecordMigration = {
    integration: "example",
    version: 1,
    item: (record) => ({ ...record, status: { ...record.status, state: "watched" } }),
    feed: (record) => ({ ...record, metadata: { ...record.metadata, name: "Updated" } }),
    account: (record) => ({ ...record, metadata: { ...record.metadata, name: "Updated" } }),
};
const item = { identity: { integration: "example", id: "one" }, metadata: { custom: "retained" }, status: { state: "watch_later" as const } };
const feed = {
    identity: item.identity,
    metadata: { name: "Before", url: "https://example.com", thumbnailUrl: null },
    status: { metadataFetchedAt: null, followed: true, priority: 2, categoryId: null },
};
const account = { identity: item.identity, metadata: { name: "Before" }, status: { custom: "retained" } };

test("registered record migrations commit atomically once, isolate integrations and retain markers", async () => {
    const name = `migration-${crypto.randomUUID()}`;
    let db = await openLibrary(name);
    const other = { ...item, identity: { integration: "other", id: "one" } };
    await db.put("itemRecords", item, "item");
    await db.put("itemRecords", other, "other");
    await db.put("feedRecords", feed, "feed");
    await db.put("accountRecords", account, "account");
    await db.put("metadata", 7, "revision");
    db.close();
    db = await openLibrary(name, [migration]);
    try {
        assert.deepEqual(await db.get("itemRecords", "item"), migration.item(item));
        assert.deepEqual(await db.get("feedRecords", "feed"), migration.feed(feed));
        assert.deepEqual(await db.get("accountRecords", "account"), migration.account(account));
        assert.deepEqual(await db.get("itemRecords", "other"), other);
        assert.equal(await db.get("metadata", "revision"), 8);
        assert.equal(await db.get("metadata", "integration:example:records"), 1);
        db.close();
        db = await openLibrary(name, [
            {
                ...migration,
                item: () => {
                    throw new Error("must not repeat");
                },
            },
        ]);
        assert.equal(await db.get("metadata", "revision"), 8);
        db.close();
        db = await openLibrary(name);
        assert.equal(await db.get("metadata", "integration:example:records"), 1);
    } finally {
        db.close();
        await deleteDB(name);
    }
});

test("failed migrations roll back all writes and retry; identity changes are rejected", async () => {
    const name = `migration-${crypto.randomUUID()}`;
    let db = await openLibrary(name);
    await db.put("itemRecords", item, "item");
    await db.put("accountRecords", account, "account");
    db.close();
    await assert.rejects(
        openLibrary(name, [
            {
                ...migration,
                account: () => {
                    throw new Error("failed conversion");
                },
            },
        ]),
        /failed conversion/,
    );
    db = await openLibrary(name);
    assert.deepEqual(await db.get("itemRecords", "item"), item);
    assert.equal(await db.get("metadata", "revision"), undefined);
    assert.equal(await db.get("metadata", "integration:example:records"), undefined);
    db.close();
    await assert.rejects(openLibrary(name, [{ ...migration, item: (record) => ({ ...record, identity: { ...record.identity, id: "different" } }) }]), /changed its identity/);
    db = await openLibrary(name, [migration]);
    assert.equal(await db.get("metadata", "revision"), 1);
    db.close();
    await assert.rejects(openLibrary(name, [{ ...migration, version: 0 }]), /newer Qube build/);
    await deleteDB(name);
});

test("fresh databases record migration versions without inventing library changes", async () => {
    const name = `migration-${crypto.randomUUID()}`;
    const db = await openLibrary(name, [migration]);
    assert.equal(await db.get("metadata", "integration:example:records"), 1);
    assert.equal(await db.get("metadata", "revision"), undefined);
    db.close();
    await deleteDB(name);
});
