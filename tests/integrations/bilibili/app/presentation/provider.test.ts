import { createLibraryRegistry } from "../../../../../src/app/services/library/registry.ts";
import assert from "node:assert/strict";
import { test } from "node:test";
import { bilibiliLibrary } from "../../../../../integrations/bilibili/app/presentation/provider.ts";
import type { BilibiliUpStatus } from "../../../../../integrations/bilibili/data/models/feed.ts";
test("feed loading state is projected into status without duplicating it in persisted data", () => {
    for (const [cursor, expected] of [
        [undefined, "not_started"],
        [{ nextPage: 2, total: 100, seenIds: [] }, "partial"],
        [{ nextPage: null, total: 100, seenIds: [] }, "complete"],
    ] as const) {
        const status: BilibiliUpStatus = {
            metadataFetchedAt: null,
            followed: true,
            priority: 2,
            categoryId: "coding",
            uploads: { revision: 0, fetchedAt: null, headIds: null, history: cursor ? { ...cursor, pageSize: 30, seenIds: [...cursor.seenIds] } : null },
        };
        const record = {
            identity: { integration: "bilibili", id: "10" },
            metadata: { name: "Creator", url: "https://space.bilibili.com/10", thumbnailUrl: null, fetchedAt: 100 },
            status,
        };
        const original = structuredClone(record);
        const view = createLibraryRegistry([bilibiliLibrary]).projectFeed(record);
        assert.equal(view.status.itemsLoadState, expected);
        assert.equal(view.status.priority, 2);
        assert.equal("history" in view, false);
        assert.equal("uploads" in view.status, false);
        assert.equal("metadataFetchedAt" in view.status, false);
        assert.equal("fetchedAt" in view.metadata, false);
        assert.equal("itemsLoadState" in record.status, false);
        assert.deepEqual(record, original);
    }
});
