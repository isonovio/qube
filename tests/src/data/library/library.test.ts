import "fake-indexeddb/auto";
import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { deleteDB } from "idb";
import { openLibrary } from "../../../../src/data/storage/indexeddb/open.ts";
import { createStorage } from "../../../../src/data/storage/indexeddb/storage.ts";
import { itemKey } from "../../../../src/data/models/item.ts";
import { accountKey } from "../../../../src/data/models/account.ts";
import { feedKey } from "../../../../src/data/models/feed.ts";
import { itemRecord } from "../fixtures.ts";
import { testLibrary } from "./fixtures.ts";

async function fixture(context: TestContext) {
    const db = await openLibrary(`library-client-${crypto.randomUUID()}`);
    context.after(async () => {
        db.close();
        await deleteDB(db.name);
    });
    return { db, storage: createStorage(db) };
}

test("initialized queries read memory and committed updates reach it without reloading", async (context) => {
    const { storage } = await fixture(context);
    const snapshot = context.mock.method(storage, "snapshot");
    context.mock.method(storage, "read", async () => {
        throw new Error("unexpected storage query");
    });
    const library = await testLibrary(storage);
    const item = itemRecord();
    const account = { identity: { integration: "example", id: "1" }, metadata: { name: "One" }, status: {} };
    const feed = {
        identity: account.identity,
        metadata: { name: "Feed", url: "https://example.com", thumbnailUrl: null },
        status: { followed: true, priority: null, categoryId: null, metadataFetchedAt: null },
    };
    await library.update(async (records) => {
        await records.item(itemKey(item.identity), () => item);
        await records.account(account.identity, () => account);
        await records.feed(feedKey(feed.identity), () => feed);
    });
    await library.ready();
    assert.deepEqual(library.item(itemKey(item.identity)), item);
    assert.deepEqual(library.account(account.identity), account);
    assert.deepEqual(library.feed(feedKey(feed.identity)), feed);
    assert.equal(snapshot.mock.callCount(), 1);
});

test("reconciliation reads persisted state even when the library used for fetching is stale", async (context) => {
    const { storage, db } = await fixture(context);
    const original = itemRecord();
    const id = itemKey(original.identity);
    await storage.write((access) => access.saveItemRecord(original));
    const library = await testLibrary(storage);
    const fetchedFrom = library.item(id)!;
    // A different dashboard commits while this job is fetching; its notification has not arrived.
    await createStorage(db).write((access) => access.saveItemRecord({ ...original, status: { ...original.status, state: "watched" } }));
    assert.equal(library.item(id), fetchedFrom);
    await library.update(async (records) => {
        await records.item(id, (current) => {
            assert.equal(current!.status.state, "watched");
            return { ...current!, metadata: { title: "New metadata" } };
        });
    });
    await library.ready();
    assert.equal(library.item(id)!.status.state, "watched");
    assert.deepEqual(library.item(id)!.metadata, { title: "New metadata" });
});

test("reconciliation failures roll back records, cursor state and notifications together", async (context) => {
    const { storage, db } = await fixture(context);
    const library = await testLibrary(storage);
    const item = itemRecord();
    const identity = { integration: "example", id: "1" };
    let notifications = 0;
    storage.subscribe(() => {
        notifications++;
    });
    await assert.rejects(
        library.update(async (records) => {
            await records.item(itemKey(item.identity), () => item);
            await records.account(identity, () => ({ identity, metadata: { name: "One" }, status: { cursor: 2 } }));
            throw new Error("invalid batch");
        }),
        /invalid batch/,
    );
    assert.equal(library.item(itemKey(item.identity)), null);
    assert.equal(await db.get("accountRecords", accountKey(identity)), undefined);
    assert.equal(await db.count("itemRecords"), 0);
    assert.equal(notifications, 0);
    await assert.rejects(
        library.update(async (records) => {
            await records.item(itemKey(item.identity), () => ({ ...item, identity: { ...item.identity, id: "different" } }));
        }),
        /changed item identity/,
    );
    assert.equal(notifications, 0);
});
