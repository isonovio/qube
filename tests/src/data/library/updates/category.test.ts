import { feedKey } from "../../../../../src/data/models/feed.ts";
import "fake-indexeddb/auto";
import assert from "node:assert/strict";
import { test } from "node:test";
import { deleteDB } from "idb";
import { openLibrary } from "../../../../../src/data/storage/indexeddb/open.ts";
import { createStorage } from "../../../../../src/data/storage/indexeddb/storage.ts";
import { addCategory, renameCategory, removeCategory } from "../../../../../src/data/library/updates/category.ts";
import { sortedCategories } from "../../../../../src/data/library/queries/categories.ts";
import { saveFeedMetadata, setFeedPreferences } from "../../../../../src/data/library/updates/feed.ts";
import { bilibiliUp, upFeed } from "../../../../../integrations/bilibili/data/models/feed.ts";
async function setup(context: { after: (callback: () => Promise<void>) => void }) {
    const db = await openLibrary(`qube-categories-${crypto.randomUUID()}`);
    context.after(async () => {
        db.close();
        await deleteDB(db.name);
    });
    const storage = createStorage(db);
    const feed = bilibiliUp("1", "One");
    await storage.write((access) => saveFeedMetadata(access, upFeed(feed), 100));
    return { db, storage, feed };
}
test("category assignment is exclusive, rename retains identity, and removal unassigns while retaining preferences", async (context) => {
    const { db, storage, feed } = await setup(context);
    const first = await addCategory(storage, " Coding ");
    const second = await addCategory(storage, "Music");
    assert.equal(first.name, "Coding");
    await setFeedPreferences(storage, {
        feedId: feedKey(feed.identity),
        categoryId: first.id,
        followed: true,
        priority: 3,
    });
    await setFeedPreferences(storage, {
        feedId: feedKey(feed.identity),
        categoryId: second.id,
    });
    assert.equal((await db.get("feedRecords", feedKey(feed.identity)))?.status?.categoryId, second.id);
    await renameCategory(storage, second.id, "Audio");
    assert.deepEqual(sortedCategories(await storage.snapshot()), [{ id: second.id, name: "Audio" }, first]);
    const before = ((await db.get("feedRecords", feedKey(feed.identity)))?.status)!;
    const extended = {
        ...before,
        uploads: {
            revision: 7,
            fetchedAt: null,
            headIds: null,
            history: { nextPage: 5 },
        },
    };
    await db.put("feedRecords", { ...(await db.get("feedRecords", feedKey(feed.identity)))!, status: extended }, feedKey(feed.identity));
    await removeCategory(storage, second.id);
    assert.deepEqual((await db.get("feedRecords", feedKey(feed.identity)))?.status, {
        ...extended,
        categoryId: null,
    });
    assert.deepEqual(sortedCategories(await storage.snapshot()), [first]);
    await assert.rejects(setFeedPreferences(storage, { feedId: feedKey(feed.identity), categoryId: second.id }), /no longer exists/);
    db.close();
    const reopened = await openLibrary(db.name);
    context.after(() => reopened.close());
    assert.deepEqual(sortedCategories(await createStorage(reopened).snapshot()), [first]);
    assert.equal((await reopened.get("feedRecords", feedKey(feed.identity)))?.status?.categoryId, null);
});
test("blank, reserved and duplicate category names fail; simultaneous create permits only one name", async (context) => {
    const { storage } = await setup(context);
    await assert.rejects(addCategory(storage, "  "), /Enter/);
    await assert.rejects(addCategory(storage, "Unassigned"), /reserved/);
    const results = await Promise.allSettled([addCategory(storage, "News"), addCategory(storage, " news ")]);
    assert.equal(results.filter((result) => result.status === "fulfilled").length, 1);
    const other = await addCategory(storage, "Other");
    await assert.rejects(renameCategory(storage, other.id, "NEWS"), /already exists/);
    await assert.rejects(renameCategory(storage, "missing", "Missing"), /no longer exists/);
});
test("category removal and a concurrent assignment cannot leave a dangling reference", async (context) => {
    const { storage, db, feed } = await setup(context);
    const category = await addCategory(storage, "News");
    const results = await Promise.allSettled([
        removeCategory(storage, category.id),
        setFeedPreferences(storage, {
            feedId: feedKey(feed.identity),
            categoryId: category.id,
        }),
    ]);
    assert.equal(results[0]?.status, "fulfilled");
    assert.equal(results[1]?.status, "rejected");
    assert.equal((await db.get("feedRecords", feedKey(feed.identity)))?.status?.categoryId, null);
});
