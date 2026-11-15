import assert from "node:assert/strict";
import { test } from "node:test";
import { runExclusive } from "../../../../../src/app/services/scheduling/exclusive.ts";

function locks(available: boolean): Pick<LockManager, "request"> {
    return {
        request: async (
            name: string,
            options: LockOptions,
            callback: LockGrantedCallback<void>,
        ) => {
            assert.equal(name, "qube:bilibili:load");
            assert.equal(options.ifAvailable, true);
            return callback(available ? { name, mode: "exclusive" } : null);
        },
    } as Pick<LockManager, "request">;
}

test("manual lock contention reports busy while periodic contention skips work", async () => {
    let runs = 0;
    const work = async () => {
        runs++;
    };
    await assert.rejects(
        runExclusive("qube:bilibili:load", work, locks(false)),
        /another Qube tab/,
    );
    await runExclusive("qube:bilibili:load", work, locks(false), true);
    assert.equal(runs, 0);
    await runExclusive("qube:bilibili:load", work, locks(true));
    assert.equal(runs, 1);
});

test("operation failures propagate through the lock boundary", async () => {
    await assert.rejects(
        runExclusive(
            "qube:bilibili:load",
            async () => {
                throw new Error("failed save");
            },
            locks(true),
        ),
        /failed save/,
    );
});
