import assert from "node:assert/strict";
import { test } from "node:test";

import { createLoadGate } from "#integrations/bilibili/app/services/load-gate.svelte.ts";

test("the load gate admits one load at a time here and shares one lock across tabs", async (context) => {
    const previous = Object.getOwnPropertyDescriptor(globalThis, "navigator");
    let available = false;
    let runs = 0;
    Object.defineProperty(globalThis, "navigator", {
        configurable: true,
        value: {
            locks: {
                request: async (name: string, options: LockOptions, callback: LockGrantedCallback<void>) => {
                    assert.equal(name, "qube:bilibili:load");
                    assert.equal(options.ifAvailable, true);
                    return callback(available ? { name, mode: "exclusive" } : null);
                },
            },
        },
    });
    context.after(() => {
        if (previous) Object.defineProperty(globalThis, "navigator", previous);
        else Reflect.deleteProperty(globalThis, "navigator");
    });
    const gate = createLoadGate();
    const load = async () => {
        runs++;
    };
    await gate.run(load, true);
    await assert.rejects(gate.run(load), /another Qube tab/);
    assert.equal(runs, 0);
    assert.equal(gate.busy, false);
    available = true;
    let release!: () => void;
    const first = gate.run(() => new Promise((resolve) => (release = resolve)));
    assert.equal(gate.busy, true);
    await gate.run(load);
    assert.equal(runs, 0);
    release();
    await first;
    assert.equal(gate.busy, false);
    await gate.run(load);
    assert.equal(runs, 1);
    await assert.rejects(
        gate.run(async () => {
            throw new Error("request failed");
        }),
        /request failed/,
    );
    assert.equal(gate.busy, false);
});
