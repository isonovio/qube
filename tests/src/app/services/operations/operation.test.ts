import assert from "node:assert/strict";
import { test } from "node:test";

import { createOperation, failureMessage, isRunning, successMessage } from "#src/app/services/operations/operation.svelte.ts";

test("an operation ignores a second run while one is in flight and reports its outcome", async () => {
    const operation = createOperation();
    let release!: (message: string | void) => void;
    let calls = 0;
    const first = operation.run(() => {
        calls++;
        return new Promise((resolve) => {
            release = resolve;
        });
    }, "Failed.");
    assert.equal(isRunning(operation.state), true);
    assert.equal(await operation.run(async () => void calls++, "Failed."), false);
    assert.equal(calls, 1);
    release("Saved.");
    assert.equal(await first, true);
    assert.deepEqual(operation.state, { phase: "succeeded", message: "Saved." });
    assert.equal(successMessage(operation.state), "Saved.");
    assert.equal(await operation.run(async () => {}, "Failed."), true);
    assert.deepEqual(operation.state, { phase: "idle" });
});

test("a failed operation keeps its message until the next run, using the error text, the fallback, or a custom description", async () => {
    const operation = createOperation();
    assert.equal(
        await operation.run(async () => {
            throw new Error("Disk full");
        }, "Failed."),
        false,
    );
    assert.equal(failureMessage(operation.state), "Disk full");
    await operation.run(async () => {
        throw "not an error";
    }, "Failed.");
    assert.equal(failureMessage(operation.state), "Failed.");
    await operation.run(
        async () => {
            throw new Error("raw");
        },
        (cause) => `Described: ${(cause as Error).message}`,
    );
    assert.deepEqual(operation.state, { phase: "failed", message: "Described: raw" });
    assert.equal(await operation.run(async () => {}, "Failed."), true);
    assert.equal(failureMessage(operation.state), "");
});

test("clearing forgets a finished outcome but leaves a run in flight alone", async () => {
    const operation = createOperation();
    await operation.run(async () => "Saved.", "Failed.");
    operation.clear();
    assert.deepEqual(operation.state, { phase: "idle" });
    let release!: () => void;
    const running = operation.run(() => new Promise((resolve) => (release = resolve)), "Failed.");
    operation.clear();
    assert.deepEqual(operation.state, { phase: "running" });
    release();
    await running;
});
