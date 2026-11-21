import assert from "node:assert/strict";
import { test } from "node:test";
import { runBilibiliLoad } from "../../../../../integrations/bilibili/app/services/execution.ts";

test("Bilibili loading shares one lock and only automatic work skips contention", async (context) => {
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
    const load = async () => {
        runs++;
    };
    await runBilibiliLoad(load, true);
    await assert.rejects(runBilibiliLoad(load), /another Qube tab/);
    assert.equal(runs, 0);
    available = true;
    await runBilibiliLoad(load);
    assert.equal(runs, 1);
    await assert.rejects(
        runBilibiliLoad(async () => {
            throw new Error("request failed");
        }),
        /request failed/,
    );
});
