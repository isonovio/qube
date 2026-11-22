import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";

import { createJobs } from "#src/app/services/jobs/state.svelte.ts";
import type { Library } from "#src/data/library/library.ts";
import { bilibiliFailure, createBilibiliControl } from "#integrations/bilibili/app/controls/bilibili.svelte.ts";
import { createFeedVideoControl } from "#integrations/bilibili/app/controls/feed-controller.svelte.ts";
import { createLoadGate } from "#integrations/bilibili/app/services/load-gate.svelte.ts";
import { bilibiliAccountKey } from "#integrations/bilibili/data/models/account.ts";
import { bilibiliUp } from "#integrations/bilibili/data/models/feed.ts";
import { accountLibrary } from "#tests/integrations/bilibili/library.ts";
const unusedLibrary: Library = {
    ready: async () => {
        assert.fail("unexpected work");
    },
    item: () => null,
    account: () => null,
    feed: () => null,
    update: async () => {
        throw new Error("unexpected work");
    },
};
test("control owns one timer and cannot restart after disposal", (context) => {
    context.mock.timers.enable({ apis: ["setInterval"] });
    const start = context.mock.method(globalThis, "setInterval");
    const stop = context.mock.method(globalThis, "clearInterval");
    const control = createBilibiliControl(unusedLibrary, createJobs(), createLoadGate());
    control.start();
    control.start();
    assert.equal(start.mock.callCount(), 1);
    assert.equal(start.mock.calls[0]!.arguments[1], 5 * 60000);
    control.dispose();
    control.dispose();
    control.start();
    assert.equal(stop.mock.callCount(), 1);
    assert.equal(start.mock.callCount(), 1);
    context.mock.timers.tick(5 * 60000);
});
test("disposed controls do not begin work when a pending lock callback arrives", async (context) => {
    const previous = Object.getOwnPropertyDescriptor(globalThis, "navigator");
    let grant: () => Promise<void> = async () => {};
    Object.defineProperty(globalThis, "navigator", {
        configurable: true,
        value: {
            locks: {
                request: (_name: string, _options: LockOptions, callback: LockGrantedCallback<Promise<void>>) =>
                    new Promise<void>((resolve, reject) => {
                        grant = async () => {
                            try {
                                await callback({ name: "qube:bilibili:load", mode: "exclusive" });
                                resolve();
                            } catch (cause) {
                                reject(cause);
                            }
                        };
                    }),
            },
        },
    });
    context.after(() => {
        if (previous) Object.defineProperty(globalThis, "navigator", previous);
        else Reflect.deleteProperty(globalThis, "navigator");
    });
    const gate = createLoadGate();
    const global = createBilibiliControl(unusedLibrary, createJobs(), gate);
    const feed = createFeedVideoControl(unusedLibrary, createJobs(), bilibiliUp("1", "Creator").identity, gate);
    const globalLoad = global.loadRecentHistory();
    global.dispose();
    await grant();
    await globalLoad;
    assert.deepEqual(global.state, { phase: "idle" });
    assert.equal(gate.busy, false);
    const feedLoad = feed.loadLatest();
    feed.dispose();
    await grant();
    await feedLoad;
    assert.deepEqual(feed.state, { phase: "idle" });
    assert.equal(gate.busy, false);
});

function grantLocks(context: TestContext, available: () => boolean = () => true): void {
    const previous = Object.getOwnPropertyDescriptor(globalThis, "navigator");
    Object.defineProperty(globalThis, "navigator", {
        configurable: true,
        value: {
            locks: { request: async (name: string, _options: LockOptions, callback: LockGrantedCallback<void>) => callback(available() ? { name, mode: "exclusive" } : null) },
        },
    });
    context.after(() => {
        if (previous) Object.defineProperty(globalThis, "navigator", previous);
        else Reflect.deleteProperty(globalThis, "navigator");
    });
}

test("an unapproved account moves the control to confirming, and confirming approves it and resumes the same load", async (context) => {
    grantLocks(context);
    let signedIn = true;
    context.mock.method(globalThis, "fetch", async (input: string | URL | Request) => {
        if (String(input).includes("history/cursor")) return new Response(JSON.stringify({ code: 0, data: { list: [] } }));
        return new Response(JSON.stringify(signedIn ? { code: 0, data: { isLogin: true, mid: 7, uname: "Seven" } } : { code: -101 }));
    });
    const library = await accountLibrary({}, false);
    const gate = createLoadGate();
    const control = createBilibiliControl(library.store, createJobs(), gate);
    context.after(control.dispose);
    const loading = control.loadRecentHistory();
    await loading;
    assert.deepEqual(control.state, { phase: "confirming", account: { id: "7", name: "Seven" }, load: "recentHistory", failure: null });
    assert.equal(gate.busy, false);
    control.cancel();
    assert.deepEqual(control.state, { phase: "idle" });
    await control.confirm();
    assert.equal(library.store.account(bilibiliAccountKey("7")), null);
    await control.loadRecentHistory();
    await control.confirm();
    assert.equal(library.store.account(bilibiliAccountKey("7"))?.metadata.name, "Seven");
    assert.deepEqual(control.state, { phase: "idle" });
    signedIn = false;
    await control.loadRecentHistory();
    assert.equal(control.state.phase, "failed");
    assert.match(bilibiliFailure(control.state), /Sign in to Bilibili/);
});

test("a load held by another tab is reported for manual work and skipped silently for automatic work", async (context) => {
    let lockRequests = 0;
    grantLocks(context, () => {
        lockRequests++;
        return false;
    });
    context.mock.timers.enable({ apis: ["setInterval"] });
    const previous = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
    Object.defineProperty(globalThis, "localStorage", { configurable: true, value: { getItem: () => null, setItem() {} } });
    context.after(() => {
        if (previous) Object.defineProperty(globalThis, "localStorage", previous);
        else Reflect.deleteProperty(globalThis, "localStorage");
    });
    const gate = createLoadGate();
    const control = createBilibiliControl(unusedLibrary, createJobs(), gate);
    context.after(control.dispose);
    control.start();
    context.mock.timers.tick(5 * 60000);
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(lockRequests, 1);
    assert.deepEqual(control.state, { phase: "idle" });
    assert.equal(gate.busy, false);
    await control.loadRecentHistory();
    assert.deepEqual(control.state, { phase: "failed", message: "This operation is running in another Qube tab." });
    assert.equal(gate.busy, false);
});
