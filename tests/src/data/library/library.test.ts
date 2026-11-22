import { setItemStates } from "../../../../src/data/library/updates/item.ts";
import { addCategory, removeCategory } from "../../../../src/data/library/updates/category.ts";
import { setFeedPreferences } from "../../../../src/data/library/updates/feed.ts";
import type { CommittedUpdate } from "../../../../src/data/library/changes.ts";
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

test("category identity protection rolls back earlier writes and publishes no partial update", async (context) => {
    const { storage, db } = await fixture(context);
    const library = await testLibrary(storage);
    let commits = 0;
    storage.subscribe(() => commits++);
    await assert.rejects(
        library.update(async (records) => {
            await records.category("first", () => ({ id: "first", name: "First" }));
            await records.category("second", () => ({ id: "other", name: "Wrong" }));
        }),
        /changed category identity/,
    );
    assert.equal(await db.count("categories"), 0);
    assert.equal(commits, 0);
    await library.update(async (records) => {
        await records.category("first", () => ({ id: "first", name: "First" }));
        assert.deepEqual(await records.categories(), [{ id: "first", name: "First" }]);
    });
    assert.equal(commits, 1);
});

test("core actions use one committed writer path for memory and backup subscribers", async (context) => {
    const { storage } = await fixture(context);
    const library = await testLibrary(storage);
    const item = itemRecord();
    const identity = { integration: "example", id: "creator" };
    await library.update(async (records) => {
        await records.item(itemKey(item.identity), () => item);
        await records.feedMetadata({ identity, metadata: { name: "Creator", url: "", thumbnailUrl: null } }, 1000);
    });
    const category = await addCategory(library, "News");
    await setFeedPreferences(library, { feedId: feedKey(identity), categoryId: category.id, priority: 3 });
    const commits: CommittedUpdate[] = [];
    storage.subscribe((update) => commits.push(update));
    await setItemStates(library, [itemKey(item.identity), itemKey(item.identity)], "watch_later");
    await library.ready();
    assert.equal(library.item(itemKey(item.identity))?.status.state, "watch_later");
    assert.equal(commits.length, 1);
    assert.equal(commits[0]!.items.upserts.length, 1);
    await removeCategory(library, category.id);
    await library.ready();
    assert.equal(library.feed(feedKey(identity))?.status.categoryId, null);
    assert.equal(library.feed(feedKey(identity))?.status.priority, 3);
    assert.equal(commits.length, 2);
    assert.deepEqual(commits[1]!.categories.deleted, [category.id]);
    assert.equal(commits[1]!.feeds.upserts[0]?.status.categoryId, null);
    await assert.rejects(setItemStates(library, [itemKey(item.identity), "missing"], "watched"), /not saved/);
    assert.equal(commits.length, 2);
    assert.equal(library.item(itemKey(item.identity))?.status.state, "watch_later");
});
