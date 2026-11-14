import assert from "node:assert/strict";
import { test } from "node:test";
import { readRefreshSchedule, saveRefreshSchedule, finishRefresh, refreshDue } from "../../../src/app/refresh-schedule.ts";

function memory(initial: string | null = null) {
    let value = initial;
    return { getItem: (_key: string) => value, setItem: (_key: string, next: string) => { value = next; } };
}

test("refresh is due after the selected interval, and Off never becomes due", () => {
    const storage = memory();
    assert.equal(readRefreshSchedule(storage).minutes, 15);
    assert.equal(refreshDue(readRefreshSchedule(storage), 0), true);
    finishRefresh(storage, 1000, "", false);
    assert.equal(refreshDue(readRefreshSchedule(storage), 900999), false);
    assert.equal(refreshDue(readRefreshSchedule(storage), 901000), true);
    saveRefreshSchedule(storage, { minutes: 0 });
    assert.equal(refreshDue(readRefreshSchedule(storage), Number.MAX_SAFE_INTEGER), false);
});

test("success, failure and cancellation persist without losing settings changed during a run", () => {
    const storage = memory();
    finishRefresh(storage, 100, "", false);
    finishRefresh(storage, 200, "Network unavailable", false);
    saveRefreshSchedule(storage, { minutes: 30 });
    const stopped = finishRefresh(storage, 300, "", true);
    assert.equal(stopped.minutes, 30);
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
    for (const value of ["{", "null", "[]", '{"minutes":-1,"lastFinishedAt":"bad","lastSuccessAt":-1,"lastError":false}']) {
        const schedule = readRefreshSchedule(memory(value));
        assert.equal(schedule.minutes, 15);
        assert.equal(schedule.lastFinishedAt, null);
        assert.equal(schedule.lastSuccessAt, null);
        assert.equal(schedule.lastError, "");
    }
});
