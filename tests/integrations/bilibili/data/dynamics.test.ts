import "fake-indexeddb/auto";
import assert from "node:assert/strict";
import { test } from "node:test";
import { deleteDB } from "idb";
import { openLibrary } from "../../../../src/data/storage/indexeddb/create.ts";
import { createStorage } from "../../../../src/data/storage/indexeddb/transaction.ts";
import { approveAccount } from "../../../../src/data/updates/account.ts";
import { loadBilibiliAccountStatus } from "../../../../integrations/bilibili/data/source.ts";
import { applyDynamics } from "../../../../integrations/bilibili/data/dynamics.ts";
import {
    saveVideoSnapshot,
    loadSavedItems,
} from "../../../../integrations/bilibili/data/item.ts";
import { setItemState } from "../../../../src/data/updates/item.ts";
import { snapshot } from "../fixtures.ts";

test("dynamic snapshots and account cursor commit together, preserve state, and reject stale or unknown accounts", async (context) => {
    const name = `qube-dynamics-${crypto.randomUUID()}`;
    const db = await openLibrary(name);
    context.after(async () => {
        db.close();
        await deleteDB(name);
    });
    const storage = createStorage(db);
    await approveAccount(
        storage,
        { integration: "bilibili", accountId: "1" },
        "One",
    );
    const original = snapshot();
    await saveVideoSnapshot(storage, original);
    await setItemState(storage, original.id, "watch_later");
    const previous = (await loadBilibiliAccountStatus(storage, "1"))!;
    const next = {
        ...previous,
        revision: previous.revision + 1,
        dynamicsEndAt: 100,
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
    await applyDynamics(storage, next, [partial]);
    const [saved] = await loadSavedItems(storage);
    assert.equal(saved?.status.state, "watch_later");
    assert.equal(saved?.item.metadata.title, "New title");
    assert.equal(
        saved?.item.metadata.publishedAt,
        original.metadata.publishedAt,
    );
    assert.equal(saved?.item.partsComplete, true);
    assert.deepEqual(
        (await loadBilibiliAccountStatus(storage, "1"))?.dynamicsEndAt,
        100,
    );
    await assert.rejects(applyDynamics(storage, next, []), /changed/);
    await assert.rejects(
        applyDynamics(storage, { ...next, accountId: "unknown" }, []),
        /Confirm/,
    );
    const fresh = { ...partial, id: "bilibili:video:BVnew", bvid: "BVnew" };
    await assert.rejects(
        applyDynamics(storage, { ...next, revision: 2, dynamicsEndAt: 200 }, [
            fresh,
            { ...fresh, id: "bad" },
        ]),
        /identity/,
    );
    assert.equal(await db.count("items"), 1);
    assert.deepEqual(
        (await loadBilibiliAccountStatus(storage, "1"))?.dynamicsEndAt,
        100,
    );
    assert.equal(
        (await db.get("feedUserStates", original.creators[0]!.id))?.followed,
        false,
    );
});
