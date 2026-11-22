import { testWriter } from "../fixtures.ts";
import { seedItemAndFeeds } from "../../fixtures.ts";
import { testLibrary } from "../fixtures.ts";
import { feedKey } from "../../../../../src/data/models/feed.ts";
import { itemKey } from "../../../../../src/data/models/item.ts";
import "fake-indexeddb/auto";
import assert from "node:assert/strict";
import { test } from "node:test";
import { deleteDB } from "idb";
import { createStorage } from "../../../../../src/data/storage/indexeddb/storage.ts";
import { openLibrary } from "../../../../../src/data/storage/indexeddb/open.ts";
import { setItemState } from "../../../../../src/data/library/updates/item.ts";
import { setFeedPreferences } from "../../../../../src/data/library/updates/feed.ts";
import { sortedFeeds } from "../../../../../src/data/library/queries/feeds.ts";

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
                identity: { integration: "example", id: "1" },
                metadata: { name: "Creator", url: "https://example.com/creator", thumbnailUrl: null, extra: [1, 2] },
            },
        ],
        fetchedAt: 200,
    };
}

test("repeated saves deduplicate feeds and preserve feed preferences", async (context) => {
    const db = await database(context);
    const first = update();
    first.feeds.push(first.feeds[0]!);
    await seedItemAndFeeds(await testLibrary(createStorage(db)), first);
    const feedId = feedKey(first.feeds[0]!.identity);
    assert.deepEqual((await db.get("feedRecords", feedId))?.status, {
        metadataFetchedAt: 200,
        followed: false,
        priority: null,
        categoryId: null,
    });
    const extended = {
        metadataFetchedAt: 200,
        followed: false,
        priority: null,
        categoryId: null,
        integrationField: { retained: true },
    };
    await db.put("feedRecords", { ...(await db.get("feedRecords", feedId))!, status: extended }, feedId);
    await setFeedPreferences(testWriter(createStorage(db)), {
        feedId,
        followed: true,
        priority: 2,
        categoryId: "coding",
    });
    await seedItemAndFeeds(await testLibrary(createStorage(db)), {
        ...first,
        fetchedAt: 300,
    });
    assert.deepEqual((await db.get("feedRecords", feedId))?.status, {
        ...extended,
        metadataFetchedAt: 300,
        followed: true,
        priority: 2,
        categoryId: "coding",
    });
    assert.equal(await db.count("itemRecords"), 1);
    await assert.rejects(
        setFeedPreferences(testWriter(createStorage(db)), {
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
    await seedItemAndFeeds(await testLibrary(createStorage(db)), newer);
    const older = update();
    older.identity.id = "2";
    older.feeds[0]!.metadata.name = "Old name";
    await seedItemAndFeeds(await testLibrary(createStorage(db)), older);
    assert.equal(await db.count("itemRecords"), 2);
    assert.deepEqual((await db.get("feedRecords", feedKey(newer.feeds[0]!.identity)))?.metadata, newer.feeds[0]!.metadata);
});

test("partial preference edits preserve concurrent follow changes and preserve category assignment", async (context) => {
    const db = await database(context);
    const first = update();
    const storage = createStorage(db);
    await seedItemAndFeeds(await testLibrary(storage), first);
    const feedId = feedKey(first.feeds[0]!.identity);
    await Promise.all([
        setFeedPreferences(testWriter(storage), { feedId, followed: true }),
        setFeedPreferences(testWriter(storage), {
            feedId,
            priority: 3,
            categoryId: "coding",
        }),
    ]);
    assert.deepEqual((await db.get("feedRecords", feedId))?.status, {
        metadataFetchedAt: 200,
        followed: true,
        priority: 3,
        categoryId: "coding",
    });
    await setFeedPreferences(testWriter(storage), { feedId, priority: null });
    assert.deepEqual((await db.get("feedRecords", feedId))?.status, {
        metadataFetchedAt: 200,
        followed: true,
        priority: null,
        categoryId: "coding",
    });
    await assert.rejects(setFeedPreferences(testWriter(storage), { feedId, priority: 1.5 }), /positive integer/);
    await assert.rejects(setFeedPreferences(testWriter(storage), { feedId, priority: 8 }), /1 to 7/);
});

test("saved creators retain metadata and status across reopen", async (context) => {
    const db = await database(context);
    const storage = createStorage(db);
    const source = update();
    const feed = source.feeds[0]!;
    const key = feedKey(feed.identity);
    await seedItemAndFeeds(await testLibrary(storage), source);
    await setFeedPreferences(testWriter(storage), { feedId: key, priority: 2, categoryId: "coding" });
    const name = db.name;
    db.close();
    const reopened = await openLibrary(name);
    context.after(() => reopened.close());
    assert.deepEqual(sortedFeeds(await createStorage(reopened).snapshot()), [
        {
            identity: feed.identity,
            metadata: feed.metadata,
            status: { metadataFetchedAt: 200, followed: false, priority: 2, categoryId: "coding" },
        },
    ]);
});

test("identical local feed ids from different integrations remain isolated", async (context) => {
    const db = await database(context);
    const storage = createStorage(db);
    const first = update();
    const second = update();
    second.identity.integration = "other";
    second.feeds[0]!.identity.integration = "other";
    await seedItemAndFeeds(await testLibrary(storage), first);
    await seedItemAndFeeds(await testLibrary(storage), second);
    const firstKey = feedKey(first.feeds[0]!.identity);
    const secondKey = feedKey(second.feeds[0]!.identity);
    await setFeedPreferences(testWriter(storage), { feedId: firstKey, followed: true, priority: 7 });
    assert.equal((await db.get("feedRecords", secondKey))?.status.followed, false);
    assert.equal((await db.get("feedRecords", secondKey))?.status.priority, null);
    assert.equal(await db.count("feedRecords"), 2);
});
