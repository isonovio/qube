import assert from "node:assert/strict";
import { test } from "node:test";
import { committedUpdateSchema } from "../../../../../src/app/services/storage/notification-schema.ts";

function update() {
    const identity = { integration: "example", id: "1" };
    return {
        revision: 1,
        items: { upserts: [{ identity, metadata: { custom: [1, 2] }, status: { state: "watched", playback: { custom: true } }, extra: 1 }], deleted: [] },
        feeds: {
            upserts: [
                {
                    identity,
                    metadata: { name: "Feed", url: "", thumbnailUrl: null, custom: 2 },
                    status: { followed: true, priority: null, categoryId: null, metadataFetchedAt: null, cursor: 3 },
                },
            ],
            deleted: [],
        },
        accounts: { upserts: [{ identity, metadata: { name: "Account", custom: 4 }, status: { cursor: 5 } }], deleted: [] },
        categories: { upserts: [{ id: "a", name: "Category", extra: 6 }], deleted: ["b"] },
    };
}

test("cross-tab validation retains integration extensions throughout committed records", () => {
    const original = update();
    assert.deepEqual(committedUpdateSchema.parse(original), original);
});

test("malformed cross-tab revisions, changes and records are rejected", () => {
    const original = update();
    for (const value of [
        null,
        {},
        { ...original, revision: 0 },
        { ...original, revision: 1.5 },
        { ...original, items: { upserts: [null], deleted: [] } },
        { ...original, categories: { upserts: [], deleted: [1] } },
        { ...original, items: { upserts: [{ identity: { id: "1" }, status: { state: "watched" } }], deleted: [] } },
    ]) {
        assert.equal(committedUpdateSchema.safeParse(value).success, false);
    }
});
