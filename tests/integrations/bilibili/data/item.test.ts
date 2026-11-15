import "fake-indexeddb/auto";
import assert from "node:assert/strict";
import { test } from "node:test";
import { deleteDB } from "idb";
import { createStorage } from "../../../../src/data/storage/indexeddb/transaction.ts";
import { openLibrary } from "../../../../src/data/storage/indexeddb/create.ts";
import {
    saveItem,
    setItemState,
    setItemStates,
} from "../../../../src/data/updates/item.ts";
import { saveVideoSnapshot } from "../../../../integrations/bilibili/data/item.ts";
import { snapshot } from "../fixtures.ts";

test("metadata reconciliation preserves edits and status extensions, then reopens only for new parts", async (context) => {
    const name = `qube-app-test-${crypto.randomUUID()}`;
    const db = await openLibrary(name);
    context.after(async () => {
        db.close();
        await deleteDB(name);
    });
    const initial = await saveVideoSnapshot(createStorage(db), snapshot());
    initial.status.parts["101"] = {
        latestPlayback: {
            positionSeconds: 12,
            durationSeconds: 60,
            viewedAt: 1500,
            completionReported: false,
        },
        completedAt: null,
    };
    await db.put("itemStatuses", initial.status);
    await setItemState(createStorage(db), initial.item.id, "watched");
    const renamed = snapshot(2000);
    renamed.metadata.title = "Updated";
    const refreshed = await saveVideoSnapshot(createStorage(db), renamed);
    assert.equal(refreshed.status.state, "watched");
    assert.deepEqual(refreshed.status.parts, initial.status.parts);
    assert.equal(refreshed.item.metadata.title, "Updated");
    const stale = await saveVideoSnapshot(createStorage(db), snapshot(500));
    assert.equal(stale.item.metadata.title, "Updated");
    assert.equal(stale.status.state, "watched");
    const added = snapshot(3000);
    added.parts.push({
        identifier: "303",
        position: 3,
        title: "Added",
        durationSeconds: 30,
    });
    const reopened = await saveVideoSnapshot(createStorage(db), added);
    assert.equal(reopened.status.state, "unwatched");
    assert.deepEqual(
        (await createStorage(db).read((access) => access.loadItemRecords()))[0],
        reopened,
    );
});

test("a delayed fetch reconciles against a newer user edit inside the transaction", async (context) => {
    const name = `qube-app-test-${crypto.randomUUID()}`;
    const db = await openLibrary(name);
    context.after(async () => {
        db.close();
        await deleteDB(name);
    });
    const saved = await saveVideoSnapshot(createStorage(db), snapshot());
    await Promise.all([
        setItemState(createStorage(db), saved.item.id, "watched"),
        saveVideoSnapshot(createStorage(db), snapshot(2000)),
        setItemState(createStorage(db), saved.item.id, "ignored"),
    ]);
    const status = await db.get("itemStatuses", saved.item.id);
    assert.equal(status?.state, "ignored");
});

test("partial and complete creator snapshots reconcile links without deleting feed preferences", async (context) => {
    const name = `qube-app-test-${crypto.randomUUID()}`;
    const db = await openLibrary(name);
    context.after(async () => {
        db.close();
        await deleteDB(name);
    });
    const saved = await saveVideoSnapshot(createStorage(db), snapshot());
    const next = snapshot(2000);
    next.creators = [];
    next.creatorsComplete = false;
    await saveVideoSnapshot(createStorage(db), next);
    assert.equal(await db.count("itemFeeds"), 1);
    next.fetchedAt = 3000;
    next.creatorsComplete = true;
    next.creators = [
        {
            id: "bilibili:up:20",
            type: "bilibili_up",
            mid: "20",
            metadata: {
                name: "Other",
                url: "https://space.bilibili.com/20",
                thumbnailUrl: null,
            },
        },
    ];
    await saveVideoSnapshot(createStorage(db), next);
    assert.deepEqual(await db.getAll("itemFeeds"), [
        { itemId: saved.item.id, feedId: "bilibili:up:20" },
    ]);
    assert.equal(await db.count("feeds"), 2);
    assert.equal(await db.count("feedUserStates"), 2);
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
        item: {
            id: "example:item:1",
            type: "example",
            metadata: { publishedAt: 100 },
            extra: { parts: [{ id: "part1", duration: 90 }] },
        },
        status: {
            itemId: "example:item:1",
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

test("records retain flavor fields after closing and reopening the database", async (context) => {
    const db = await database(context);
    const expected = update();
    await saveItem(createStorage(db), expected.item.id, () => expected);
    const name = db.name;
    db.close();
    const reopened = await openLibrary(name);
    context.after(() => reopened.close());
    assert.deepEqual(
        await createStorage(reopened).read((access) =>
            access.loadItemRecords(),
        ),
        [{ item: expected.item, status: expected.status }],
    );
    assert.deepEqual(
        (await reopened.get("feeds", expected.feeds[0]!.id))?.data,
        expected.feeds[0],
    );
    assert.equal(await reopened.countFromIndex("items", "publishedAt", 100), 1);
});

test("failure after writes rolls back every store, including previous relationships", async (context) => {
    const db = await database(context);
    const first = update();
    await saveItem(createStorage(db), first.item.id, () => first);
    const stores = [
        "items",
        "itemStatuses",
        "feeds",
        "feedUserStates",
        "itemFeeds",
    ] as const;
    const before = await Promise.all(stores.map((store) => db.getAll(store)));
    await assert.rejects(
        saveItem(createStorage(db), first.item.id, () => ({
            ...first,
            fetchedAt: 400,
            status: { ...first.status, state: "watched" },
            feeds: [{ id: "new-feed" }, { id: "" }],
        })),
        /Invalid feed identity/,
    );
    assert.deepEqual(
        await Promise.all(stores.map((store) => db.getAll(store))),
        before,
    );
});

test("concurrent state changes are exclusive and preserve current status extensions", async (context) => {
    const db = await database(context);
    const first = update();
    await saveItem(createStorage(db), first.item.id, () => first);
    const secondConnection = await openLibrary(db.name);
    context.after(() => secondConnection.close());
    await Promise.all([
        setItemState(createStorage(db), first.item.id, "watched"),
        setItemState(
            createStorage(secondConnection),
            first.item.id,
            "unwatched",
        ),
    ]);
    assert.deepEqual(await db.get("itemStatuses", first.item.id), {
        ...first.status,
        state: "unwatched",
    });
    await assert.rejects(
        setItemState(createStorage(db), "missing", "watched"),
        /not saved/,
    );
});

test("each state replaces the prior choice and persists without losing playback evidence", async (context) => {
    const db = await database(context);
    const storage = createStorage(db);
    const original = await saveVideoSnapshot(storage, snapshot());
    original.status.parts["101"] = {
        latestPlayback: {
            viewedAt: 1500,
            positionSeconds: 20,
            durationSeconds: 60,
            completionReported: false,
        },
        completedAt: null,
    };
    await db.put("itemStatuses", original.status);
    for (const state of [
        "watch_later",
        "watched",
        "ignored",
        "unwatched",
    ] as const) {
        await setItemState(storage, original.item.id, state);
        assert.deepEqual(await db.get("itemStatuses", original.item.id), {
            ...original.status,
            state,
        });
    }
    await setItemState(storage, original.item.id, "watch_later");
    const updated = await saveVideoSnapshot(storage, snapshot(2000));
    assert.equal(updated.status.state, "watch_later");
    assert.deepEqual(updated.status.parts, original.status.parts);
});

test("bulk state changes are exclusive, deduplicated and preserve unselected records and playback", async (context) => {
    const db = await database(context);
    const storage = createStorage(db);
    const first = update();
    await saveItem(storage, first.item.id, () => first);
    const second = {
        ...first,
        item: { ...first.item, id: "second" },
        status: { ...first.status, itemId: "second" },
    };
    const outside = {
        ...first,
        item: { ...first.item, id: "outside" },
        status: { ...first.status, itemId: "outside" },
    };
    await saveItem(storage, second.item.id, () => second);
    await saveItem(storage, outside.item.id, () => outside);
    for (const state of ["watched", "watch_later", "ignored"] as const) {
        await setItemStates(
            storage,
            [first.item.id, first.item.id, second.item.id],
            state,
        );
        assert.deepEqual(await db.get("itemStatuses", first.item.id), {
            ...first.status,
            state,
        });
        assert.deepEqual(await db.get("itemStatuses", second.item.id), {
            ...second.status,
            state,
        });
        assert.deepEqual(
            await db.get("itemStatuses", outside.item.id),
            outside.status,
        );
    }
    const before = await db.getAll("itemStatuses");
    await setItemStates(storage, [], "watched");
    assert.deepEqual(await db.getAll("itemStatuses"), before);
});

test("a missing item rolls back the entire bulk status change", async (context) => {
    const db = await database(context);
    const storage = createStorage(db);
    const first = update();
    await saveItem(storage, first.item.id, () => first);
    await assert.rejects(
        setItemStates(storage, [first.item.id, "missing"], "watched"),
        /not saved/,
    );
    assert.deepEqual(await db.get("itemStatuses", first.item.id), first.status);
});

test("first complete details preserve a watched choice made while metadata was incomplete", async (context) => {
    const db = await database(context);
    const storage = createStorage(db);
    for (const knownParts of [0, 1]) {
        const partial = snapshot(1000 + knownParts * 10000);
        partial.bvid = `BVpartial${knownParts}`;
        partial.id = `bilibili:video:${partial.bvid}`;
        partial.parts = partial.parts.slice(0, knownParts);
        partial.partsComplete = false;
        await saveVideoSnapshot(storage, partial);
        const details = {
            ...snapshot(partial.fetchedAt + 1000),
            id: partial.id,
            bvid: partial.bvid,
        };
        await setItemState(storage, partial.id, "watched");
        const loaded = await saveVideoSnapshot(storage, details);
        assert.equal(loaded.item.partsComplete, true);
        assert.equal(loaded.status.state, "watched");
        assert.equal(
            (await db.get("itemStatuses", partial.id))?.state,
            "watched",
        );
        assert.deepEqual(loaded.status.knownPartIds, ["101", "202"]);

        const added = {
            ...details,
            fetchedAt: details.fetchedAt + 1000,
            parts: [
                ...details.parts,
                {
                    identifier: "303",
                    position: 3,
                    title: "Added later",
                    durationSeconds: 30,
                },
            ],
        };
        assert.equal(
            (await saveVideoSnapshot(storage, added)).status.state,
            "unwatched",
        );
    }
});
