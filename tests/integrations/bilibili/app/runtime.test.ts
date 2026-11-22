import assert from "node:assert/strict";
import { test } from "node:test";

import { createJobs } from "#src/app/services/jobs/state.svelte.ts";
import { createLibraryRegistry } from "#src/app/services/library/registry.ts";
import type { Library } from "#src/data/library/library.ts";
import { feedKey } from "#src/data/models/feed.ts";
import { bilibiliIntegration } from "#integrations/bilibili/app/runtime.svelte.ts";
import { type BilibiliFeedRecord, bilibiliUp, createUploadsStatus } from "#integrations/bilibili/data/models/feed.ts";

test("feed controls use current library state with identity-only inputs and a narrow projected view", () => {
    let record: BilibiliFeedRecord | null = {
        ...bilibiliUp("10", "Creator"),
        status: { followed: true, priority: 2, categoryId: null, metadataFetchedAt: 100, uploads: createUploadsStatus() },
    };
    const identity = record.identity;
    const id = feedKey(identity);
    const library: Library = {
        ready: async () => {},
        item: () => null,
        account: () => null,
        feed: (key) => (key === id ? record : null),
        update: async () => {
            throw new Error("unexpected write");
        },
    };
    const runtime = bilibiliIntegration.create(library, createJobs());
    try {
        const view = createLibraryRegistry([bilibiliIntegration.library]).projectFeed(record);
        assert.equal("uploads" in view.status, false);
        runtime.openFeed(view.identity);
        function controls() {
            return runtime.feedControls(identity)[0]!.controls;
        }
        function available(id: string) {
            const control = controls().find((control) => control.id === id);
            assert.equal(control?.kind, "action");
            return control?.kind === "action" && control.available;
        }
        assert.equal(available("older"), false);
        record = { ...record, status: { ...record.status, uploads: { ...record.status.uploads, history: { pageSize: 50, nextPage: 2, total: 75, seenIds: [] } } } };
        assert.equal(view.status.itemsLoadState, "not_started");
        assert.equal(available("older"), true);
        record = { ...record, status: { ...record.status, uploads: { ...record.status.uploads, history: { ...record.status.uploads.history!, nextPage: null } } } };
        assert.equal(available("older"), false);
        assert.equal(
            controls().some((control) => control.id === "end"),
            true,
        );
        record = { ...record, status: { ...record.status, followed: false } };
        assert.equal(available("latest"), false);
        runtime.openFeed({ integration: "other", id: "10" });
        assert.deepEqual(runtime.feedControls(identity), []);
        runtime.openFeed(identity);
        record = null;
        assert.deepEqual(runtime.feedControls(identity), []);
        runtime.openFeed(null);
        assert.deepEqual(runtime.feedControls(identity), []);
    } finally {
        runtime.dispose();
    }
});
