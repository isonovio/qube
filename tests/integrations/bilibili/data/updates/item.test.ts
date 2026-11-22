import { testWriter } from "../../../../src/data/library/fixtures.ts";
import { seedItemAndFeeds } from "../../../../src/data/fixtures.ts";
import { testLibrary } from "../../../../src/data/library/fixtures.ts";
import "fake-indexeddb/auto";
import { deleteDB } from "idb";
import assert from "node:assert/strict";
import { test } from "node:test";
import { videoKey } from "../../../../../integrations/bilibili/data/models/video.ts";
import { saveVideoSnapshot } from "../../../../../integrations/bilibili/data/updates/item.ts";
import { setItemState, setItemStates } from "../../../../../src/data/library/updates/item.ts";
import { feedKey } from "../../../../../src/data/models/feed.ts";
import { itemKey } from "../../../../../src/data/models/item.ts";
import { openLibrary } from "../../../../../src/data/storage/indexeddb/open.ts";
import { createStorage } from "../../../../../src/data/storage/indexeddb/storage.ts";
import { snapshot } from "../../fixtures.ts";
import { readItems } from "../../read-items.ts";
test("metadata reconciliation preserves edits and status extensions, then reopens only for new parts", async (context) => {
    const name = `qube-app-test-${crypto.randomUUID()}`;
    const db = await openLibrary(name);
    context.after(async () => {
        db.close();
        await deleteDB(name);
    });
    const initial = await saveVideoSnapshot(await testLibrary(createStorage(db)), snapshot());
    initial.status.playback.parts["101"] = {
        latestPlayback: {
            positionSeconds: 12,
            durationSeconds: 60,
            viewedAt: 1500,
            completionReported: false,
        },
        completedAt: null,
        reportedCompletedAt: null,
    };
    await createStorage(db).write((access) => access.saveItemRecord(initial));
    await setItemState(testWriter(createStorage(db)), itemKey(initial.identity), "watched");
    const renamed = snapshot(2000);
    renamed.metadata.title = "Updated";
    const refreshed = await saveVideoSnapshot(await testLibrary(createStorage(db)), renamed);
    assert.equal(refreshed.status.state, "watched");
    assert.deepEqual(refreshed.status.playback.parts, initial.status.playback.parts);
    assert.equal(refreshed.metadata.title, "Updated");
    const stale = await saveVideoSnapshot(await testLibrary(createStorage(db)), snapshot(500));
    assert.equal(stale.metadata.title, "Updated");
    assert.equal(stale.status.state, "watched");
    const added = snapshot(3000);
    added.parts.push({
        position: 3,
        title: "Added",
        durationSeconds: 30,
        cid: "303",
    });
    const reopened = await saveVideoSnapshot(await testLibrary(createStorage(db)), added);
    assert.equal(reopened.status.state, "unwatched");
    assert.deepEqual((await createStorage(db).read((access) => access.loadItemRecords()))[0], reopened);
});
test("a delayed fetch reconciles against a newer user edit inside the transaction", async (context) => {
    const name = `qube-app-test-${crypto.randomUUID()}`;
    const db = await openLibrary(name);
    context.after(async () => {
        db.close();
        await deleteDB(name);
    });
    const saved = await saveVideoSnapshot(await testLibrary(createStorage(db)), snapshot());
    await Promise.all([
        setItemState(testWriter(createStorage(db)), itemKey(saved.identity), "watched"),
        saveVideoSnapshot(await testLibrary(createStorage(db)), snapshot(2000)),
        setItemState(testWriter(createStorage(db)), itemKey(saved.identity), "ignored"),
    ]);
    const status = (await db.get("itemRecords", itemKey(saved.identity)))?.status;
    assert.equal(status?.state, "ignored");
});
test("partial and complete creator snapshots reconcile stored creator membership without deleting feed preferences", async (context) => {
    const name = `qube-app-test-${crypto.randomUUID()}`;
    const db = await openLibrary(name);
    context.after(async () => {
        db.close();
        await deleteDB(name);
    });
    const saved = await saveVideoSnapshot(await testLibrary(createStorage(db)), snapshot());
    const next = snapshot(2000);
    next.creators = [];
    next.creatorsComplete = false;
    await saveVideoSnapshot(await testLibrary(createStorage(db)), next);
    assert.deepEqual((await readItems(createStorage(db)))[0]!.metadata.creators, saved.metadata.creators);
    next.fetchedAt = 3000;
    next.creatorsComplete = true;
    next.creators = [
        {
            metadata: {
                name: "Other",
                url: "https://space.bilibili.com/20",
                thumbnailUrl: null,
            },
            identity: {
                integration: "bilibili",
                id: "20",
            },
        },
    ];
    await saveVideoSnapshot(await testLibrary(createStorage(db)), next);
    assert.deepEqual((await readItems(createStorage(db)))[0]!.metadata.creators, next.creators);
    assert.equal(await db.count("feedRecords"), 2);
});
async function database(context: { after: (fn: () => Promise<void>) => void }) {
    const name = `qube-test-${crypto.randomUUID()}`;
    const db = await openLibrary(name);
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
test("records retain flavor fields after closing and reopening the database", async (context) => {
    const db = await database(context);
    const expected = update();
    await seedItemAndFeeds(await testLibrary(createStorage(db)), expected);
    const name = db.name;
    db.close();
    const reopened = await openLibrary(name);
    context.after(() => reopened.close());
    assert.deepEqual(await createStorage(reopened).read((access) => access.loadItemRecords()), [
        { identity: expected.identity, metadata: expected.metadata, status: expected.status },
    ]);
    assert.deepEqual((await reopened.get("feedRecords", feedKey(expected.feeds[0]!.identity)))?.metadata, expected.feeds[0]!.metadata);
});
test("failure after writes rolls back every store, including previous relationships", async (context) => {
    const db = await database(context);
    const first = update();
    await seedItemAndFeeds(await testLibrary(createStorage(db)), first);
    const stores = ["itemRecords", "feedRecords"] as const;
    const before = await Promise.all(stores.map((store) => db.getAll(store)));
    await assert.rejects(
        seedItemAndFeeds(await testLibrary(createStorage(db)), {
            ...first,
            fetchedAt: 400,
            status: { ...first.status, state: "watched" },
            feeds: [
                { ...first.feeds[0]!, identity: { integration: "example", id: "new" } },
                { ...first.feeds[0]!, identity: { integration: "example", id: "" } },
            ],
        }),
        /Invalid feed identity/,
    );
    assert.deepEqual(await Promise.all(stores.map((store) => db.getAll(store))), before);
});
test("concurrent state changes are exclusive and preserve current status extensions", async (context) => {
    const db = await database(context);
    const first = update();
    await seedItemAndFeeds(await testLibrary(createStorage(db)), first);
    const secondConnection = await openLibrary(db.name);
    context.after(() => secondConnection.close());
    await Promise.all([
        setItemState(testWriter(createStorage(db)), itemKey(first.identity), "watched"),
        setItemState(testWriter(createStorage(secondConnection)), itemKey(first.identity), "unwatched"),
    ]);
    assert.deepEqual((await db.get("itemRecords", itemKey(first.identity)))?.status, {
        ...first.status,
        state: "unwatched",
    });
    await assert.rejects(setItemState(testWriter(createStorage(db)), "missing", "watched"), /not saved/);
});
test("each state replaces the prior choice and persists without losing playback evidence", async (context) => {
    const db = await database(context);
    const storage = createStorage(db);
    const original = await saveVideoSnapshot(await testLibrary(storage), snapshot());
    original.status.playback.parts["101"] = {
        latestPlayback: {
            viewedAt: 1500,
            positionSeconds: 20,
            durationSeconds: 60,
            completionReported: false,
        },
        completedAt: null,
        reportedCompletedAt: null,
    };
    await createStorage(db).write((access) => access.saveItemRecord(original));
    for (const state of ["watch_later", "watched", "ignored", "unwatched"] as const) {
        await setItemState(testWriter(storage), itemKey(original.identity), state);
        assert.deepEqual((await db.get("itemRecords", itemKey(original.identity)))?.status, {
            ...original.status,
            state,
        });
    }
    await setItemState(testWriter(storage), itemKey(original.identity), "watch_later");
    const updated = await saveVideoSnapshot(await testLibrary(storage), snapshot(2000));
    assert.equal(updated.status.state, "watch_later");
    assert.deepEqual(updated.status.playback.parts, original.status.playback.parts);
});
test("bulk state changes are exclusive, deduplicated and preserve unselected records and playback", async (context) => {
    const db = await database(context);
    const storage = createStorage(db);
    const first = update();
    await seedItemAndFeeds(await testLibrary(storage), first);
    const second = {
        ...first,
        identity: { ...first.identity, id: "second" },
        status: { ...first.status },
    };
    const outside = {
        ...first,
        identity: { ...first.identity, id: "outside" },
        status: { ...first.status },
    };
    await seedItemAndFeeds(await testLibrary(storage), second);
    await seedItemAndFeeds(await testLibrary(storage), outside);
    for (const state of ["watched", "watch_later", "ignored"] as const) {
        await setItemStates(testWriter(storage), [itemKey(first.identity), itemKey(first.identity), itemKey(second.identity)], state);
        assert.deepEqual((await db.get("itemRecords", itemKey(first.identity)))?.status, {
            ...first.status,
            state,
        });
        assert.deepEqual((await db.get("itemRecords", itemKey(second.identity)))?.status, {
            ...second.status,
            state,
        });
        assert.deepEqual((await db.get("itemRecords", itemKey(outside.identity)))?.status, outside.status);
    }
    const before = await db.getAll("itemRecords");
    await setItemStates(testWriter(storage), [], "watched");
    assert.deepEqual(await db.getAll("itemRecords"), before);
});
test("a missing item rolls back the entire bulk status change", async (context) => {
    const db = await database(context);
    const storage = createStorage(db);
    const first = update();
    await seedItemAndFeeds(await testLibrary(storage), first);
    await assert.rejects(setItemStates(testWriter(storage), [itemKey(first.identity), "missing"], "watched"), /not saved/);
    assert.deepEqual((await db.get("itemRecords", itemKey(first.identity)))?.status, first.status);
});
test("first complete details preserve a watched choice made while metadata was incomplete", async (context) => {
    const db = await database(context);
    const storage = createStorage(db);
    for (const knownParts of [0, 1]) {
        const partial = snapshot(1000 + knownParts * 10000);
        partial.bvid = `BVpartial${knownParts}`;
        partial.parts = partial.parts.slice(0, knownParts);
        partial.partsComplete = false;
        await saveVideoSnapshot(await testLibrary(storage), partial);
        const details = {
            ...snapshot(partial.fetchedAt + 1000),
            bvid: partial.bvid,
        };
        await setItemState(testWriter(storage), videoKey(partial.bvid), "watched");
        const loaded = await saveVideoSnapshot(await testLibrary(storage), details);
        assert.equal(loaded.metadata.parts.complete, true);
        assert.equal(loaded.status.state, "watched");
        assert.equal((await db.get("itemRecords", videoKey(partial.bvid)))?.status?.state, "watched");
        assert.deepEqual(loaded.status.knownPartIds, ["101", "202"]);
        const added = {
            ...details,
            fetchedAt: details.fetchedAt + 1000,
            parts: [
                ...details.parts,
                {
                    position: 3,
                    title: "Added later",
                    durationSeconds: 30,
                    cid: "303",
                },
            ],
        };
        assert.equal((await saveVideoSnapshot(await testLibrary(storage), added)).status.state, "unwatched");
    }
});

test("creator persistence failure rolls back the reconciled video and all creator changes", async (context) => {
    const db = await database(context);
    const library = await testLibrary(createStorage(db));
    await saveVideoSnapshot(library, snapshot());
    const before = await Promise.all([db.getAll("itemRecords"), db.getAll("feedRecords"), db.get("metadata", "revision")]);
    const next = snapshot(2000);
    next.metadata.title = "Updated";
    next.creators[0]!.metadata.name = "Updated creator";
    next.creators.push({ identity: { integration: "bilibili", id: "20" }, metadata: { name: "Second", url: "https://space.bilibili.com/20", thumbnailUrl: null } });
    const failing: import("../../../../../src/data/library/updates/records.ts").LibraryWriter = {
        update: (operation) =>
            library.update((records) =>
                operation({
                    ...records,
                    async feedMetadata(feed, fetchedAt, onlyMissing) {
                        if (feed.identity.id === "20") throw new Error("Creator write failed");
                        await records.feedMetadata(feed, fetchedAt, onlyMissing);
                    },
                }),
            ),
    };
    await assert.rejects(saveVideoSnapshot(failing, next), /Creator write failed/);
    assert.deepEqual(await Promise.all([db.getAll("itemRecords"), db.getAll("feedRecords"), db.get("metadata", "revision")]), before);
    assert.equal(library.item(videoKey(next.bvid))?.metadata && (library.item(videoKey(next.bvid))!.metadata as { title: string }).title, "Video");
});
