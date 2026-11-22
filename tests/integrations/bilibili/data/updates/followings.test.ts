import "fake-indexeddb/auto";

import assert from "node:assert/strict";
import { test } from "node:test";

import { deleteDB } from "idb";

import { approveAccount } from "#src/data/library/updates/account.ts";
import { setFeedPreferences } from "#src/data/library/updates/feed.ts";
import { accountKey } from "#src/data/models/account.ts";
import { feedKey } from "#src/data/models/feed.ts";
import { openLibrary } from "#src/data/storage/indexeddb/open.ts";
import { createStorage } from "#src/data/storage/indexeddb/storage.ts";
import { bilibiliUp } from "#integrations/bilibili/data/models/feed.ts";
import { applyFollowedFeeds } from "#integrations/bilibili/data/updates/followings.ts";
import { readAccountStatus, testLibrary } from "#tests/integrations/bilibili/library.ts";
import { testWriter } from "#tests/src/data/library/fixtures.ts";
async function setup(context: { after: (callback: () => Promise<void>) => void }) {
    const db = await openLibrary(`qube-followings-${crypto.randomUUID()}`);
    context.after(async () => {
        db.close();
        await deleteDB(db.name);
    });
    await db.put("categories", { id: "coding", name: "Coding" });
    const storage = createStorage(db);
    for (const accountId of ["1", "2"]) await approveAccount(await testLibrary(storage), { integration: "bilibili", id: accountId }, accountId);
    async function save(accountId: string, ids: string[]) {
        const previous = (await readAccountStatus(storage, {
            id: accountId,
            integration: "bilibili",
        }))!;
        const feeds = ids.map((id) => bilibiliUp(id, `Creator ${id}`));
        await applyFollowedFeeds(
            await testLibrary(storage),
            accountKey({ integration: "bilibili", id: accountId }),
            {
                ...previous,
                revision: previous.revision + 1,
                history: {
                    ...previous.history,
                },
                followings: {
                    ...previous.followings,
                    feedIds: feeds.map((feed) => feedKey(feed.identity)),
                },
                dynamics: {
                    coverage: previous.dynamics.coverage,
                    pending: previous.dynamics.pending,
                },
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
    await setFeedPreferences(testWriter(storage), {
        key: feedKey({ integration: "bilibili", id: "10" }),
        priority: 3,
        categoryId: "coding",
    });
    await save("2", ["10"]);
    const metadataFetchedAt = (await db.get("feedRecords", '["bilibili","10"]'))!.status.metadataFetchedAt;
    await save("1", []);
    assert.equal((await db.get("feedRecords", '["bilibili","10"]'))?.status?.followed, true);
    assert.equal((await db.get("feedRecords", '["bilibili","20"]'))?.status?.followed, false);
    await save("2", []);
    assert.deepEqual((await db.get("feedRecords", '["bilibili","10"]'))?.status, {
        metadataFetchedAt,
        followed: false,
        priority: 3,
        categoryId: "coding",
    });
    assert.equal(await db.count("feedRecords"), 2);
    assert.equal(await db.count("itemRecords"), 0);
});
test("stale updates and failures roll back membership, metadata, and account status", async (context) => {
    const { db, storage, save } = await setup(context);
    const previous = (await readAccountStatus(storage, {
        id: "1",
        integration: "bilibili",
    }))!;
    await save("1", ["10"]);
    await assert.rejects(
        applyFollowedFeeds(
            await testLibrary(storage),
            accountKey({ integration: "bilibili", id: "1" }),
            {
                ...previous,
                revision: 1,
                history: {
                    ...previous.history,
                },
                followings: {
                    ...previous.followings,
                    feedIds: [],
                },
                dynamics: {
                    coverage: previous.dynamics.coverage,
                    pending: previous.dynamics.pending,
                },
            },
            [],
            1000,
        ),
        /changed/,
    );
    const current = (await readAccountStatus(storage, {
        id: "1",
        integration: "bilibili",
    }))!;
    const stores = ["feedRecords", "accountRecords"] as const;
    const before = await Promise.all(stores.map((store) => db.getAll(store)));
    const feeds = [bilibiliUp("20", "New"), { ...bilibiliUp("30", "Invalid"), identity: { integration: "bilibili", id: "" } }];
    await assert.rejects(
        applyFollowedFeeds(
            await testLibrary(storage),
            accountKey({ integration: "bilibili", id: "1" }),
            {
                ...current,
                revision: current.revision + 1,
                history: {
                    ...current.history,
                },
                followings: {
                    ...current.followings,
                    feedIds: feeds.map((feed) => feedKey(feed.identity)),
                },
                dynamics: {
                    coverage: current.dynamics.coverage,
                    pending: current.dynamics.pending,
                },
            },
            feeds,
            2000,
        ),
        /Invalid feed identity/,
    );
    assert.deepEqual(await Promise.all(stores.map((store) => db.getAll(store))), before);
});
