import assert from "node:assert/strict";
import { test } from "node:test";
import { itemIntegrations } from "../../../src/app/integrations.ts";
import { videoSnapshot } from "../../../integrations/bilibili/api/video-snapshot.ts";

test("registered behavior exposes common watched status and preserves user decisions across refresh", () => {
    const fetched = videoSnapshot({
        identifier: "BVexample", title: "Example", thumbnailUrl: null, publishedAt: null,
        creators: [{ identifier: "1", name: "Creator", thumbnailUrl: null }],
        parts: [{ identifier: "101", page: 1, title: "First", durationSeconds: 60 }],
    }, 1000);
    const integration = itemIntegrations[fetched.type];
    const item = integration.reconcile(null, fetched);
    const state = integration.markWatched(item, integration.createState(item), true);
    state.ignored = true;
    assert.equal(integration.summarize(item, state).watched, true);
    fetched.fetchedAt = 2000;
    fetched.parts.push({ identifier: "202", position: 2, title: "New", durationSeconds: 30 });
    const refreshed = integration.reconcile(item, fetched);
    assert.equal(integration.summarize(refreshed, state).watched, false);
    assert.equal(state.ignored, true);
    assert.equal(state.parts["101"]?.manualWatched, true);
    assert.equal(state.parts["202"], undefined);
});
