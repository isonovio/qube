import assert from "node:assert/strict";
import { test } from "node:test";
import { refreshDue, refreshOutcome } from "../../../../../integrations/bilibili/app/services/scheduling.ts";
import type { RefreshState } from "../../../../../integrations/bilibili/data/models/refresh-state.ts";

const empty: RefreshState = { lastFinishedAt: null, lastSuccessAt: null, lastFailureAt: null, lastError: "" };

test("refresh is due five minutes after the last completed run", () => {
    assert.equal(refreshDue(empty, 0), true);
    const state = { ...empty, ...refreshOutcome(1000, "", false) };
    assert.equal(refreshDue(state, 300999), false);
    assert.equal(refreshDue(state, 301000), true);
});

test("success, failure and cancellation retain their previous outcomes", () => {
    let state = { ...empty, ...refreshOutcome(100, "", false) };
    state = { ...state, ...refreshOutcome(200, "Network unavailable", false) };
    state = { ...state, ...refreshOutcome(300, "", true) };
    assert.deepEqual(state, { lastFinishedAt: 300, lastSuccessAt: 100, lastFailureAt: 200, lastError: "Network unavailable" });
    state = { ...state, ...refreshOutcome(400, "", false) };
    assert.deepEqual(state, { lastFinishedAt: 400, lastSuccessAt: 400, lastFailureAt: 200, lastError: "Network unavailable" });
});
