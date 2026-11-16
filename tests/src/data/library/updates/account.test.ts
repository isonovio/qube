import { accountKey } from "../../../../../src/data/models/account.ts";
import { itemKey } from "../../../../../src/data/models/item.ts";
import { itemRecord } from "../../fixtures.ts";
import "fake-indexeddb/auto";
import assert from "node:assert/strict";
import { test } from "node:test";
import { deleteDB } from "idb";
import { approveAccount, writeAccountUpdates } from "../../../../../src/data/library/updates/account.ts";
import { isKnownAccount } from "../../../../../src/data/library/queries/accounts.ts";
import { openLibrary } from "../../../../../src/data/storage/indexeddb/create.ts";
import { createStorage } from "../../../../../src/data/storage/indexeddb/transaction.ts";

test("known accounts persist independently across accounts and integrations", async (context) => {
    const name = `qube-accounts-${crypto.randomUUID()}`;
    const db = await openLibrary(name);
    context.after(async () => {
        db.close();
        await deleteDB(name);
    });
    const storage = createStorage(db);
    const first = { integration: "bilibili", id: "1" };
    const second = { integration: "bilibili", id: "2" };
    const other = { integration: "other", id: "1" };
    assert.equal(isKnownAccount(await storage.snapshot(), first), false);
    const approved = await approveAccount(storage, first, "First");
    assert.equal(isKnownAccount(await storage.snapshot(), second), false);
    assert.equal(isKnownAccount(await storage.snapshot(), other), false);
    await approveAccount(storage, second, "Second");
    await approveAccount(storage, other, null);
    const renamed = await approveAccount(storage, first, "Renamed");
    assert.deepEqual(renamed.status, approved.status);
    db.close();
    const reopened = await openLibrary(name);
    context.after(() => reopened.close());
    assert.equal(await reopened.count("accountRecords"), 3);
    for (const identity of [first, second, other]) assert.equal(isKnownAccount(await createStorage(reopened).snapshot(), identity), true);
    assert.equal((await reopened.get("accountRecords", accountKey(first)))?.metadata.name, "Renamed");
});

test("account-derived writes require known identity and roll back as one transaction", async (context) => {
    const name = `qube-account-write-${crypto.randomUUID()}`;
    const db = await openLibrary(name);
    context.after(async () => {
        db.close();
        await deleteDB(name);
    });
    const storage = createStorage(db);
    const identity = { integration: "bilibili", id: "1" };
    let called = false;
    await assert.rejects(
        writeAccountUpdates(storage, identity, async () => {
            called = true;
        }),
        /Confirm this account/,
    );
    assert.equal(called, false);
    await approveAccount(storage, identity, "Example");
    const record = itemRecord("shared");
    await assert.rejects(
        writeAccountUpdates(storage, identity, async (access) => {
            await access.saveItemRecord(record);
            throw new Error("Import failed");
        }),
        /Import failed/,
    );
    assert.equal(await db.count("itemRecords"), 0);
    await writeAccountUpdates(storage, identity, (access) => access.saveItemRecord(record));
    await approveAccount(storage, { ...identity, id: "2" }, "Second");
    await writeAccountUpdates(storage, { ...identity, id: "2" }, async (access) => {
        const existing = await access.loadItemRecord(itemKey(record.identity));
        assert.deepEqual(existing, record);
        await access.saveItemRecord({
            ...existing!,
            status: { ...existing!.status, state: "ignored" },
        });
    });
    assert.equal(await db.count("itemRecords"), 1);
    assert.deepEqual((await db.get("itemRecords", itemKey(record.identity)))?.status, {
        ...record.status,
        state: "ignored",
    });
});

test("reapproving an account preserves integration status and metadata extensions", async (context) => {
    const db = await openLibrary(`account-extensions-${crypto.randomUUID()}`);
    context.after(async () => {
        db.close();
        await deleteDB(db.name);
    });
    const storage = createStorage(db);
    const identity = { integration: "bilibili", id: "1" };
    const status = { revision: 9, historyCursor: { max: 12 }, followedFeedIds: ["creator"] };
    await storage.write((access) => access.saveAccountRecord({ identity, metadata: { name: "Old", ...{ custom: "retained" } }, status }));
    const updated = await approveAccount(storage, identity, "New");
    assert.deepEqual(updated, { identity, metadata: { name: "New", custom: "retained" }, status });
    assert.deepEqual(await db.get("accountRecords", accountKey(identity)), updated);
});
