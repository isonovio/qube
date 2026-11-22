import { testLibrary } from "../fixtures.ts";
import { accountKey } from "../../../../../src/data/models/account.ts";
import { itemKey } from "../../../../../src/data/models/item.ts";
import { itemRecord } from "../../fixtures.ts";
import "fake-indexeddb/auto";
import assert from "node:assert/strict";
import { test } from "node:test";
import { deleteDB } from "idb";
import { approveAccount } from "../../../../../src/data/library/updates/account.ts";
import { accountByIdentity } from "../../../../../src/data/library/queries/accounts.ts";
import { openLibrary } from "../../../../../src/data/storage/indexeddb/open.ts";
import { createStorage } from "../../../../../src/data/storage/indexeddb/storage.ts";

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
    assert.equal(accountByIdentity(await storage.snapshot(), first), null);
    const approved = await approveAccount(await testLibrary(storage), first, "First");
    assert.equal(accountByIdentity(await storage.snapshot(), second), null);
    assert.equal(accountByIdentity(await storage.snapshot(), other), null);
    await approveAccount(await testLibrary(storage), second, "Second");
    await approveAccount(await testLibrary(storage), other, null);
    const renamed = await approveAccount(await testLibrary(storage), first, "Renamed");
    assert.deepEqual(renamed.status, approved.status);
    db.close();
    const reopened = await openLibrary(name);
    context.after(() => reopened.close());
    assert.equal(await reopened.count("accountRecords"), 3);
    for (const identity of [first, second, other]) assert.notEqual(accountByIdentity(await createStorage(reopened).snapshot(), identity), null);
    assert.equal((await reopened.get("accountRecords", accountKey(first)))?.metadata.name, "Renamed");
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
    const updated = await approveAccount(await testLibrary(storage), identity, "New");
    assert.deepEqual(updated, { identity, metadata: { name: "New", custom: "retained" }, status });
    assert.deepEqual(await db.get("accountRecords", accountKey(identity)), updated);
});
