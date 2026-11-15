import "fake-indexeddb/auto";
import assert from "node:assert/strict";
import { test } from "node:test";
import { deleteDB } from "idb";
import {
    approveAccount,
    writeAccountUpdates,
} from "../../../../src/data/updates/account.ts";
import { isKnownAccount } from "../../../../src/data/queries/accounts.ts";
import { openLibrary } from "../../../../src/data/storage/indexeddb/create.ts";
import { createStorage } from "../../../../src/data/storage/indexeddb/transaction.ts";

test("known accounts persist independently across accounts and integrations", async (context) => {
    const name = `qube-accounts-${crypto.randomUUID()}`;
    const db = await openLibrary(name);
    context.after(async () => {
        db.close();
        await deleteDB(name);
    });
    const storage = createStorage(db);
    const first = { integration: "bilibili", accountId: "1" };
    const second = { integration: "bilibili", accountId: "2" };
    const other = { integration: "other", accountId: "1" };
    assert.equal(await isKnownAccount(storage, first), false);
    const approved = await approveAccount(storage, first, "First");
    assert.equal(await isKnownAccount(storage, second), false);
    assert.equal(await isKnownAccount(storage, other), false);
    await approveAccount(storage, second, "Second");
    await approveAccount(storage, other, null);
    const renamed = await approveAccount(storage, first, "Renamed");
    assert.equal(renamed.status.approvedAt, approved.status.approvedAt);
    db.close();
    const reopened = await openLibrary(name);
    context.after(() => reopened.close());
    assert.equal(await reopened.count("accounts"), 3);
    for (const identity of [first, second, other])
        assert.equal(
            await isKnownAccount(createStorage(reopened), identity),
            true,
        );
    assert.equal(
        (await reopened.get("accounts", [first.integration, first.accountId]))
            ?.metadata.name,
        "Renamed",
    );
});

test("account-derived writes require known identity and roll back as one transaction", async (context) => {
    const name = `qube-account-write-${crypto.randomUUID()}`;
    const db = await openLibrary(name);
    context.after(async () => {
        db.close();
        await deleteDB(name);
    });
    const storage = createStorage(db);
    const identity = { integration: "bilibili", accountId: "1" };
    let called = false;
    await assert.rejects(
        writeAccountUpdates(storage, identity, async () => {
            called = true;
        }),
        /Confirm this account/,
    );
    assert.equal(called, false);
    await approveAccount(storage, identity, "Example");
    const record = {
        item: { id: "shared" },
        status: { itemId: "shared", state: "watched" as const },
    };
    await assert.rejects(
        writeAccountUpdates(storage, identity, async (access) => {
            await access.saveItemRecord(record);
            throw new Error("Import failed");
        }),
        /Import failed/,
    );
    assert.equal(await db.count("items"), 0);
    await writeAccountUpdates(storage, identity, (access) =>
        access.saveItemRecord(record),
    );
    await approveAccount(storage, { ...identity, accountId: "2" }, "Second");
    await writeAccountUpdates(
        storage,
        { ...identity, accountId: "2" },
        async (access) => {
            const existing = await access.loadItemRecord("shared");
            assert.deepEqual(existing, record);
            await access.saveItemRecord({
                ...existing!,
                status: { ...existing!.status, state: "ignored" },
            });
        },
    );
    assert.equal(await db.count("items"), 1);
    assert.deepEqual(await db.get("itemStatuses", "shared"), {
        ...record.status,
        state: "ignored",
    });
});
