import "fake-indexeddb/auto";
import assert from "node:assert/strict";
import { test } from "node:test";
import { deleteDB } from "idb";
import { openLibrary } from "../../../../src/data/storage/indexeddb/create.ts";
import { createStorage } from "../../../../src/data/storage/indexeddb/transaction.ts";
import { approveAccount } from "../../../../src/data/updates/account.ts";
import {
    applyFollowedFeeds,
    followingsAccess,
} from "../../../../integrations/bilibili/data/followings.ts";
import { setFeedPreferences } from "../../../../src/data/updates/feed.ts";
import { bilibiliUp } from "../../../../integrations/bilibili/models/feed.ts";

async function setup(context: {
    after: (callback: () => Promise<void>) => void;
}) {
    const db = await openLibrary(`qube-followings-${crypto.randomUUID()}`);
    context.after(async () => {
        db.close();
        await deleteDB(db.name);
    });
    await db.put("categories", { id: "coding", name: "Coding" });
    const storage = createStorage(db);
    for (const accountId of ["1", "2"])
        await approveAccount(
            storage,
            { integration: "bilibili", accountId },
            accountId,
        );
    async function save(accountId: string, ids: string[]) {
        const previous = (await followingsAccess(storage).loadAccountStatus({
            id: accountId,
            name: null,
        }))!;
        const feeds = ids.map((id) => bilibiliUp(id, `Creator ${id}`));
        await applyFollowedFeeds(
            storage,
            {
                ...previous,
                revision: previous.revision + 1,
                followedFeedIds: feeds.map((feed) => feed.id),
            },
            feeds,
            Date.now(),
        );
    }
    return { db, storage, save };
}

test("follow memberships combine across accounts and preserve local preferences", async (context) => {
    const { db, storage, save } = await setup(context);
    await save("1", ["10", "20"]);
    await setFeedPreferences(storage, {
        feedId: "bilibili:up:10",
        priority: 3,
        categoryId: "coding",
    });
    await save("2", ["10"]);
    await save("1", []);
    assert.equal(
        (await db.get("feedUserStates", "bilibili:up:10"))?.followed,
        true,
    );
    assert.equal(
        (await db.get("feedUserStates", "bilibili:up:20"))?.followed,
        false,
    );
    await save("2", []);
    assert.deepEqual(await db.get("feedUserStates", "bilibili:up:10"), {
        feedId: "bilibili:up:10",
        followed: false,
        priority: 3,
        categoryId: "coding",
    });
    assert.equal(await db.count("feeds"), 2);
    assert.equal(await db.count("items"), 0);
});

test("stale updates and failures roll back membership, metadata, and account status", async (context) => {
    const { db, storage, save } = await setup(context);
    const previous = (await followingsAccess(storage).loadAccountStatus({
        id: "1",
        name: null,
    }))!;
    await save("1", ["10"]);
    await assert.rejects(
        applyFollowedFeeds(
            storage,
            { ...previous, revision: 1, followedFeedIds: [] },
            [],
            1000,
        ),
        /changed/,
    );
    const current = (await followingsAccess(storage).loadAccountStatus({
        id: "1",
        name: null,
    }))!;
    const stores = ["feeds", "feedUserStates", "accountStatuses"] as const;
    const before = await Promise.all(stores.map((store) => db.getAll(store)));
    const feeds = [
        bilibiliUp("20", "New"),
        { ...bilibiliUp("30", "Invalid"), id: "" },
    ];
    await assert.rejects(
        applyFollowedFeeds(
            storage,
            {
                ...current,
                revision: current.revision + 1,
                followedFeedIds: feeds.map((feed) => feed.id),
            },
            feeds,
            2000,
        ),
        /Invalid feed identity/,
    );
    assert.deepEqual(
        await Promise.all(stores.map((store) => db.getAll(store))),
        before,
    );
});
