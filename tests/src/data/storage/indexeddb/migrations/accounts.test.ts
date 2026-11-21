import "fake-indexeddb/auto";
import assert from "node:assert/strict";
import { test } from "node:test";
import { deleteDB, openDB } from "idb";
import { accountKey } from "../../../../../../src/data/models/account.ts";
import { openLibrary } from "../../../../../../src/data/storage/indexeddb/open.ts";

async function legacyDatabase(name: string, corrupt = false) {
    const db = await openDB(name, 8, {
        upgrade(db) {
            db.createObjectStore("itemRecords").createIndex("publishedAt", "metadata.publishedAt");
            db.createObjectStore("feedRecords");
            db.createObjectStore("categories", { keyPath: "id" });
            const links = db.createObjectStore("itemFeeds", { keyPath: ["itemId", "feedId"] });
            links.createIndex("itemId", "itemId");
            links.createIndex("feedId", "feedId");
            db.createObjectStore("accounts", { keyPath: ["integration", "accountId"] });
            db.createObjectStore("accountStatuses", { keyPath: ["integration", "accountId"] });
        },
    });
    const expected = [];
    for (const identity of [
        { integration: "bilibili", id: "1" },
        { integration: "bilibili", id: "2" },
        { integration: "other", id: "1" },
    ]) {
        const metadata = { name: identity.id, custom: { keep: true } };
        const status = {
            revision: 12,
            historyCursor: { max: 42, viewAt: 100, business: "archive" },
            historySeenCursors: ["old"],
            historyPages: 5,
            historyStopReason: "",
            followedFeedIds: ['["bilibili","10"]'],
            dynamicsStartAt: 1000,
            dynamicsEndAt: 2000,
            dynamicsUpdate: { mode: "recent", endAt: 3000, targetAt: 2000, oldestAt: 2500, offset: "next", seenOffsets: ["next"] },
        };
        await db.put("accounts", { integration: identity.integration, accountId: identity.id, metadata });
        await db.put("accountStatuses", {
            integration: identity.integration,
            accountId: corrupt && identity.integration === "other" ? "missing" : identity.id,
            approvedAt: 500,
            ...status,
        });
        expected.push({ identity, metadata, status });
    }
    db.close();
    return expected;
}

test("version eight migrates known accounts, source cursors and metadata without repeated identities or approval timestamps", async () => {
    const name = `account-migration-${crypto.randomUUID()}`;
    const expected = await legacyDatabase(name);
    const db = await openLibrary(name);
    try {
        assert.equal(db.version, 13);
        for (const account of expected) assert.deepEqual(await db.get("accountRecords", accountKey(account.identity)), account);
        assert.equal(await db.count("accountRecords"), 3);
        assert.equal(db.objectStoreNames.contains("accounts" as never), false);
        assert.equal(db.objectStoreNames.contains("accountStatuses" as never), false);
    } finally {
        db.close();
        await deleteDB(name);
    }
});

test("an account migration failure after earlier writes restores the entire version-eight database", async () => {
    const name = `account-migration-failure-${crypto.randomUUID()}`;
    await legacyDatabase(name, true);
    const original = await openDB(name);
    const before = { accounts: await original.getAll("accounts"), statuses: await original.getAll("accountStatuses") };
    original.close();
    await assert.rejects(openLibrary(name), /migration failed/);
    const db = await openDB(name);
    try {
        assert.equal(db.version, 8);
        assert.equal(db.objectStoreNames.contains("accountRecords"), false);
        assert.deepEqual(await db.getAll("accounts"), before.accounts);
        assert.deepEqual(await db.getAll("accountStatuses"), before.statuses);
    } finally {
        db.close();
        await deleteDB(name);
    }
});
