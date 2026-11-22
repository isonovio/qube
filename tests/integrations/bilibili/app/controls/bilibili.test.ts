import type { Library } from "../../../../../src/data/library/library.ts";
import assert from "node:assert/strict";
import { registerHooks, stripTypeScriptTypes } from "node:module";
import { test } from "node:test";
import { compileModule } from "svelte/compiler";
import { bilibiliUp } from "../../../../../integrations/bilibili/data/models/feed.ts";
const hooks = registerHooks({
    load(url, context, nextLoad) {
        const result = nextLoad(url, context);
        if (!url.endsWith(".svelte.ts")) return result;
        return {
            ...result,
            format: "module",
            source: compileModule(stripTypeScriptTypes(String(result.source)), { filename: url.replace(/\.ts$/, ".js"), generate: "server" }).js.code,
        };
    },
});
const { createBilibiliControl } = await import("../../../../../integrations/bilibili/app/controls/bilibili.svelte.ts");
const { createFeedVideoControl } = await import("../../../../../integrations/bilibili/app/controls/feed-controller.svelte.ts");
hooks.deregister();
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
    const control = createBilibiliControl(
        unusedLibrary,
        () => false,
        () => {},
    );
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
                request: (_name: string, _options: LockOptions, callback: LockGrantedCallback<void>) =>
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
    let busy = false;
    const global = createBilibiliControl(
        unusedLibrary,
        () => busy,
        (value) => {
            busy = value;
        },
    );
    const feed = createFeedVideoControl(
        unusedLibrary,
        bilibiliUp("1", "Creator").identity,
        () => busy,
        (value) => {
            busy = value;
        },
    );
    const globalLoad = global.load("recent");
    global.dispose();
    await grant();
    await globalLoad;
    assert.equal(global.error, "");
    assert.equal(busy, false);
    const feedLoad = feed.load("latest");
    feed.dispose();
    await grant();
    await feedLoad;
    assert.equal(feed.error, "");
    assert.equal(busy, false);
});
