import assert from "node:assert/strict";
import { test } from "node:test";

import { createFeedStatus } from "#src/data/models/feed.ts";
import { normalizeFeedStatus } from "#integrations/bilibili/data/models/feed.ts";

test("feed adaptation preserves preferences and extensions without initializing the stored source", () => {
    const source = { ...createFeedStatus(), followed: true, priority: 3, categoryId: "news", custom: { retained: true } };
    const before = structuredClone(source);
    const first = normalizeFeedStatus(source);
    const second = normalizeFeedStatus(source);
    assert.deepEqual(first, { ...source, uploads: { revision: 0, fetchedAt: null, headIds: null, history: null } });
    assert.deepEqual(source, before);
    assert.notStrictEqual(first.uploads, second.uploads);
    const stored = {
        ...first,
        uploads: { revision: 7, fetchedAt: 1000, headIds: ["video"], history: { pageSize: 50, nextPage: 3, total: 125, seenIds: ["video"] }, custom: "retained" },
    };
    const original = structuredClone(stored);
    assert.deepEqual(normalizeFeedStatus(stored), stored);
    assert.deepEqual(stored, original);
    const missing = { ...source, uploads: null };
    assert.deepEqual(normalizeFeedStatus(missing), first);
});

test("an upload cursor saved without a page size is read as thirty rows per page", () => {
    const legacy = { nextPage: 2, total: 60, seenIds: [] };
    const status = normalizeFeedStatus({ ...createFeedStatus(), uploads: { revision: 1, fetchedAt: null, headIds: null, history: legacy } });
    assert.equal(status.uploads.history?.pageSize, 30);
    assert.equal("pageSize" in legacy, false);
});
