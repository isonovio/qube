import { itemKey } from "../../../../src/data/models/item.ts";
import "fake-indexeddb/auto";
import assert from "node:assert/strict";
import { test } from "node:test";
import { deleteDB } from "idb";
import { createStorage } from "../../../../src/data/storage/indexeddb/transaction.ts";
import { openLibrary } from "../../../../src/data/storage/indexeddb/create.ts";
import { saveItem, setItemState } from "../../../../src/data/updates/item.ts";
import { setFeedPreferences } from "../../../../src/data/updates/feed.ts";
import { loadSavedFeeds } from "../../../../src/data/queries/feeds.ts";

async function database(context: { after: (fn: () => Promise<void>) => void }) {
    const name = `qube-test-${crypto.randomUUID()}`;
    const db = await openLibrary(name);
    await db.put("categories", { id: "coding", name: "Coding" });
    context.after(async () => {
        db.close();
        await deleteDB(name);
    });
    return db;
}

function update() {
    return {
        identity: { integration: "example", id: "1" },
        metadata: {
            url: "https://example.com/1",
            title: "Example",
            thumbnailUrl: null,
            publishedAt: 100,
            creators: [],
            parts: [],
            partsComplete: false,
            extra: { parts: [{ id: "part1", duration: 90 }] },
        },
        status: {
            parts: {},
            state: "ignored" as const,
            type: "example",
            progress: { position: 45 },
        },
        feeds: [
            {
                id: "example:feed:1",
                type: "example",
                metadata: { name: "Creator" },
                extra: [1, 2],
            },
        ],
        fetchedAt: 200,
    };
}

test("repeated saves deduplicate relationships and preserve feed preferences", async (context) => {
    const db = await database(context);
    const first = update();
    first.feeds.push(first.feeds[0]!);
    await saveItem(createStorage(db), itemKey(first.identity), () => first);
    assert.equal(await db.count("itemFeeds"), 1);
    const feedId = first.feeds[0]!.id;
    assert.deepEqual(await db.get("feedUserStates", feedId), {
        feedId,
        followed: false,
        priority: null,
        categoryId: null,
    });
    const extended = {
        feedId,
        followed: false,
        priority: null,
        categoryId: null,
        integrationField: { retained: true },
    };
    await db.put("feedUserStates", extended);
    await setFeedPreferences(createStorage(db), {
        feedId,
        followed: true,
        priority: 2,
        categoryId: "coding",
    });
    await saveItem(createStorage(db), itemKey(first.identity), () => ({
        ...first,
        fetchedAt: 300,
    }));
    assert.deepEqual(await db.get("feedUserStates", feedId), {
        ...extended,
        followed: true,
        priority: 2,
        categoryId: "coding",
    });
    assert.equal(await db.count("itemRecords"), 1);
    assert.equal(await db.count("itemFeeds"), 1);
    await assert.rejects(
        setFeedPreferences(createStorage(db), {
            feedId,
            followed: true,
            priority: 0,
            categoryId: null,
        }),
        /positive integer/,
    );
});

test("older metadata for a shared feed cannot overwrite its newer name", async (context) => {
    const db = await database(context);
    const newer = update();
    newer.fetchedAt = 500;
    await saveItem(createStorage(db), itemKey(newer.identity), () => newer);
    const older = update();
    older.identity.id = "2";
    older.feeds[0]!.metadata.name = "Old name";
    await saveItem(createStorage(db), itemKey(older.identity), () => older);
    assert.equal(await db.count("itemRecords"), 2);
    assert.deepEqual((await db.get("feeds", newer.feeds[0]!.id))?.data, newer.feeds[0]);
    assert.equal(await db.count("itemFeeds"), 2);
});

test("partial preference edits preserve concurrent follow changes and preserve category assignment", async (context) => {
    const db = await database(context);
    const first = update();
    const storage = createStorage(db);
    await saveItem(storage, itemKey(first.identity), () => first);
    const feedId = first.feeds[0]!.id;
    await Promise.all([
        setFeedPreferences(storage, { feedId, followed: true }),
        setFeedPreferences(storage, {
            feedId,
            priority: 3,
            categoryId: "coding",
        }),
    ]);
    assert.deepEqual(await db.get("feedUserStates", feedId), {
        feedId,
        followed: true,
        priority: 3,
        categoryId: "coding",
    });
    await setFeedPreferences(storage, { feedId, priority: null });
    assert.deepEqual(await db.get("feedUserStates", feedId), {
        feedId,
        followed: true,
        priority: null,
        categoryId: "coding",
    });
    await assert.rejects(setFeedPreferences(storage, { feedId, priority: 1.5 }), /positive integer/);
    await assert.rejects(setFeedPreferences(storage, { feedId, priority: 8 }), /1 to 7/);
});

test("saved creators are read with their preferences and persist across reopen", async (context) => {
    const db = await database(context);
    const storage = createStorage(db);
    const feed = {
        id: "bilibili:up:1",
        type: "bilibili_up",
        mid: "1",
        metadata: {
            name: "Creator",
            url: "https://space.bilibili.com/1",
            thumbnailUrl: null,
        },
    };
    await storage.write(async (access) => {
        await access.saveFeed({ id: feed.id, data: feed, fetchedAt: 100 });
        await access.saveFeedPreferences({
            feedId: feed.id,
            followed: false,
            priority: null,
            categoryId: null,
        });
    });
    await setFeedPreferences(storage, {
        feedId: feed.id,
        priority: 2,
        categoryId: "coding",
    });
    const name = db.name;
    db.close();
    const reopened = await openLibrary(name);
    context.after(() => reopened.close());
    assert.deepEqual(await loadSavedFeeds(createStorage(reopened)), [
        {
            feed,
            preferences: {
                feedId: feed.id,
                followed: false,
                priority: 2,
                categoryId: "coding",
            },
        },
    ]);
});
