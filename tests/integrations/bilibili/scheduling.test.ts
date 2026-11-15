import assert from "node:assert/strict";
import { test } from "node:test";
import {
    readRefreshSchedule,
    finishRefresh,
    refreshDue,
} from "../../../integrations/bilibili/scheduling.ts";

function memory(initial: string | null = null) {
    let value = initial;
    return {
        getItem: (_key: string) => value,
        setItem: (_key: string, next: string) => {
            value = next;
        },
    };
}

test("refresh is due five minutes after the last completed run", () => {
    const storage = memory();
    assert.equal(refreshDue(readRefreshSchedule(storage), 0), true);
    finishRefresh(storage, 1000, "", false);
    assert.equal(refreshDue(readRefreshSchedule(storage), 300999), false);
    assert.equal(refreshDue(readRefreshSchedule(storage), 301000), true);
});

test("success, failure and cancellation retain their previous outcomes", () => {
    const storage = memory();
    finishRefresh(storage, 100, "", false);
    finishRefresh(storage, 200, "Network unavailable", false);
    const stopped = finishRefresh(storage, 300, "", true);
    assert.equal(stopped.lastFinishedAt, 300);
    assert.equal(stopped.lastSuccessAt, 100);
    assert.equal(stopped.lastFailureAt, 200);
    assert.equal(stopped.lastError, "Network unavailable");
    const completed = finishRefresh(storage, 400, "", false);
    assert.equal(completed.lastSuccessAt, 400);
    assert.equal(completed.lastFailureAt, 200);
    assert.equal(completed.lastError, "Network unavailable");
    assert.deepEqual(readRefreshSchedule(storage), completed);
});

test("invalid saved settings recover to valid defaults", () => {
    for (const value of [
        "{",
        "null",
        "[]",
        '{"minutes":-1,"lastFinishedAt":"bad","lastSuccessAt":-1,"lastError":false}',
    ]) {
        const schedule = readRefreshSchedule(memory(value));
        assert.equal(schedule.lastFinishedAt, null);
        assert.equal(schedule.lastSuccessAt, null);
        assert.equal(schedule.lastError, "");
    }
});

test("old interval preferences do not disable the fixed five-minute schedule", () => {
    const schedule = readRefreshSchedule(
        memory('{"minutes":0,"lastFinishedAt":1000}'),
    );
    assert.equal(refreshDue(schedule, 300999), false);
    assert.equal(refreshDue(schedule, 301000), true);
});
