import "fake-indexeddb/auto";
import assert from "node:assert/strict";
import { test } from "node:test";
import { deleteDB } from "idb";
import { openLibrary } from "../../../../src/data/storage/indexeddb/create.ts";
import { createStorage } from "../../../../src/data/storage/indexeddb/transaction.ts";
import { captureLibrary } from "../../../../src/data/queries/backup.ts";
import {
    collections,
    decodeBackup,
    encodeBackup,
    prepareBackup,
    replayBackups,
    recordKey,
} from "../../../../src/data/backup/format.ts";
import { saveVideoSnapshot } from "../../../../integrations/bilibili/data/item.ts";
import { setItemState } from "../../../../src/data/updates/item.ts";
import { snapshot } from "../../../integrations/bilibili/fixtures.ts";

test("consistent capture retains all domain collections and integration fields through compressed replay", async (context) => {
    const name = `qube-capture-${crypto.randomUUID()}`;
    const db = await openLibrary(name);
    context.after(async () => {
        db.close();
        await deleteDB(name);
    });
    const storage = createStorage(db);
    const video = await saveVideoSnapshot(storage, snapshot());
    await setItemState(storage, video.item.id, "watch_later");
    await storage.write(async (access) => {
        await access.saveCategory({ id: "category", name: "Category" });
        await access.saveFeedPreferences({
            feedId: video.item.creators[0]!.id,
            followed: true,
            priority: 3,
            categoryId: "category",
        });
        const identity = { integration: "bilibili", accountId: "42" };
        await access.saveAccountRecord({
            account: { ...identity, metadata: { name: "Account" } },
            status: {
                ...identity,
                approvedAt: 1,
                revision: 9,
                ...{ historyCursor: { max: 123 }, custom: ["retained"] },
            },
        });
    });
    const captured = await captureLibrary(storage);
    assert.deepEqual(
        new Set(captured.map((record) => record.collection)),
        new Set(collections),
    );
    const prepared = prepareBackup(
        captured,
        null,
        crypto.randomUUID(),
        Date.now(),
    )!;
    const recovered = replayBackups([
        await decodeBackup(await encodeBackup(prepared.file)),
    ]);
    assert.deepEqual(recovered, captured);
    const byKey = new Map(
        recovered.map((record) => [recordKey(record), record.value]),
    );
    assert.deepEqual(
        byKey.get(recordKey({ collection: "items", id: video.item.id })),
        video.item,
    );
    assert.deepEqual(
        byKey.get(recordKey({ collection: "itemStatuses", id: video.item.id })),
        { ...video.status, state: "watch_later" },
    );
    assert.equal(
        captured.some(
            (record) => (record.collection as string) === "itemFeeds",
        ),
        false,
    );
});
