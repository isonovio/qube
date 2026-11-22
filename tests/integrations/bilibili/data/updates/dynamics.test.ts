import "fake-indexeddb/auto";

import assert from "node:assert/strict";
import { test } from "node:test";

import { deleteDB } from "idb";

import { approveAccount } from "#src/data/library/updates/account.ts";
import { setItemState } from "#src/data/library/updates/item.ts";
import { accountKey } from "#src/data/models/account.ts";
import { feedKey } from "#src/data/models/feed.ts";
import { openLibrary } from "#src/data/storage/indexeddb/open.ts";
import { createStorage } from "#src/data/storage/indexeddb/storage.ts";
import { videoKey } from "#integrations/bilibili/data/models/video.ts";
import { applyDynamics } from "#integrations/bilibili/data/updates/dynamics.ts";
import { saveVideoSnapshot } from "#integrations/bilibili/data/updates/item.ts";
import { snapshot } from "#tests/integrations/bilibili/fixtures.ts";
import { readAccountStatus, testLibrary } from "#tests/integrations/bilibili/library.ts";
import { readItems } from "#tests/integrations/bilibili/read-items.ts";
import { testWriter } from "#tests/src/data/library/fixtures.ts";
test("dynamic snapshots and account cursor commit together, preserve state, and reject stale or unknown accounts", async (context) => {
    const name = `qube-dynamics-${crypto.randomUUID()}`;
    const db = await openLibrary(name);
    context.after(async () => {
        db.close();
        await deleteDB(name);
    });
    const storage = createStorage(db);
    await approveAccount(await testLibrary(storage), { integration: "bilibili", id: "1" }, "One");
    const original = snapshot();
    await saveVideoSnapshot(await testLibrary(storage), original);
    await setItemState(testWriter(storage), videoKey(original.bvid), "watch_later");
    const previous = (await readAccountStatus(storage, { integration: "bilibili", id: "1" }))!;
    const next = {
        ...previous,
        revision: previous.revision + 1,
        dynamics: { coverage: { startAt: 0, endAt: 100, olderOffset: null }, pending: null },
    };
    const partial = {
        ...snapshot(2000),
        parts: [],
        partsComplete: false,
        creatorsComplete: false,
        metadata: {
            ...original.metadata,
            title: "New title",
            publishedAt: null,
        },
    };
    await applyDynamics(await testLibrary(storage), accountKey({ integration: "bilibili", id: "1" }), next, [partial]);
    const [saved] = await readItems(storage);
    assert.equal(saved?.status.state, "watch_later");
    assert.equal(saved?.metadata.title, "New title");
    assert.equal(saved?.metadata.publishedAt, original.metadata.publishedAt);
    assert.equal(saved?.metadata.parts.complete, true);
    assert.deepEqual((await readAccountStatus(storage, { integration: "bilibili", id: "1" }))?.dynamics.coverage?.endAt, 100);
    await assert.rejects(applyDynamics(await testLibrary(storage), accountKey({ integration: "bilibili", id: "1" }), next, []), /changed/);
    await assert.rejects(applyDynamics(await testLibrary(storage), accountKey({ integration: "bilibili", id: "unknown" }), next, []), /Confirm/);
    const fresh = { ...partial, bvid: "BVnew" };
    await assert.rejects(
        applyDynamics(
            await testLibrary(storage),
            accountKey({ integration: "bilibili", id: "1" }),
            { ...next, revision: 2, dynamics: { coverage: { startAt: 0, endAt: 200, olderOffset: null }, pending: null } },
            [fresh, { ...fresh, bvid: "" }],
        ),
        /identity/,
    );
    assert.equal(await db.count("itemRecords"), 1);
    assert.deepEqual((await readAccountStatus(storage, { integration: "bilibili", id: "1" }))?.dynamics.coverage?.endAt, 100);
    assert.equal((await db.get("feedRecords", feedKey(original.creators[0]!.identity)))?.status?.followed, false);
});
