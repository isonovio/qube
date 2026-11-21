import assert from "node:assert/strict";
import { test } from "node:test";
import { readRefreshState, saveRefreshState } from "../../../../../integrations/bilibili/data/storage/refresh-state.ts";

function memory(initial: string | null = null) {
    let value = initial;
    return {
        getItem(key: string) {
            assert.equal(key, "qube:bilibili:refresh");
            return value;
        },
        setItem(key: string, next: string) {
            assert.equal(key, "qube:bilibili:refresh");
            value = next;
        },
    };
}

test("partial refresh state writes preserve previous outcomes and the existing storage key", () => {
    const storage = memory();
    saveRefreshState(storage, { lastFinishedAt: 100, lastSuccessAt: 100 });
    const next = saveRefreshState(storage, { lastFinishedAt: 200, lastFailureAt: 200, lastError: "Network unavailable" });
    assert.deepEqual(next, { lastFinishedAt: 200, lastSuccessAt: 100, lastFailureAt: 200, lastError: "Network unavailable" });
    assert.deepEqual(readRefreshState(storage), next);
});

test("invalid saved state recovers to valid defaults", () => {
    for (const value of ["{", "null", "[]", '{"minutes":-1,"lastFinishedAt":"bad","lastSuccessAt":-1,"lastError":false}']) {
        assert.deepEqual(readRefreshState(memory(value)), { lastFinishedAt: null, lastSuccessAt: null, lastFailureAt: null, lastError: "" });
    }
});

test("legacy interval preferences are ignored without discarding refresh timestamps", () => {
    assert.deepEqual(readRefreshState(memory('{"minutes":0,"lastFinishedAt":1000}')), { lastFinishedAt: 1000, lastSuccessAt: null, lastFailureAt: null, lastError: "" });
});
