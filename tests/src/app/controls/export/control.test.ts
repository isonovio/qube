import assert from "node:assert/strict";
import { test } from "node:test";
import { registerHooks, stripTypeScriptTypes } from "node:module";
import { compileModule } from "svelte/compiler";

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
const { createExportControl } = await import("../../../../../src/app/controls/export/control.svelte.ts");
hooks.deregister();

test("export guards duplicate clicks, downloads once, cleans resources, and can retry failures", async (context) => {
    const original = Object.getOwnPropertyDescriptor(globalThis, "document");
    let clicked = 0;
    let removed = 0;
    let release!: () => void;
    const link = {
        href: "",
        download: "",
        click() {
            clicked++;
        },
        remove() {
            removed++;
        },
    };
    Object.defineProperty(globalThis, "document", { configurable: true, value: { createElement: () => link, body: { append() {} } } });
    context.after(() => {
        if (original) Object.defineProperty(globalThis, "document", original);
        else Reflect.deleteProperty(globalThis, "document");
    });
    context.mock.method(URL, "createObjectURL", () => "blob:export");
    const revoke = context.mock.method(URL, "revokeObjectURL", () => {});
    context.mock.method(globalThis, "setTimeout", (callback: () => void) => {
        release = callback;
        return 1;
    });
    let complete!: (value: { filename: string; data: Blob }) => void;
    let attempts = 0;
    const control = createExportControl(() => {
        attempts++;
        return new Promise((resolve) => {
            complete = resolve;
        });
    });
    context.after(control.dispose);
    const running = control.exportSnapshot();
    assert.equal(control.busy, true);
    await control.exportSnapshot();
    assert.equal(attempts, 1);
    complete({ filename: "snapshot.json.gz", data: new Blob(["data"]) });
    await running;
    assert.equal(clicked, 1);
    assert.equal(removed, 1);
    assert.equal(link.download, "snapshot.json.gz");
    assert.equal(link.href, "blob:export");
    assert.equal(revoke.mock.callCount(), 0);
    release();
    assert.equal(revoke.mock.callCount(), 1);
    assert.equal(control.message, "Snapshot download started.");
    assert.equal(control.busy, false);
    let failing = true;
    const retry = createExportControl(async () => {
        if (failing) throw new Error("Read failed");
        return { filename: "retry.json.gz", data: new Blob() };
    });
    context.after(retry.dispose);
    await retry.exportSnapshot();
    assert.equal(retry.error, "Read failed");
    assert.equal(retry.busy, false);
    failing = false;
    await retry.exportSnapshot();
    assert.equal(retry.error, "");
    assert.equal(clicked, 2);
    release();
});

test("disposing during preparation prevents a late download", async () => {
    let complete!: (value: { filename: string; data: Blob }) => void;
    let attempts = 0;
    const control = createExportControl(() => {
        attempts++;
        return new Promise((resolve) => {
            complete = resolve;
        });
    });
    const running = control.exportSnapshot();
    control.dispose();
    complete({ filename: "unused.json.gz", data: new Blob() });
    await running;
    await control.exportSnapshot();
    assert.equal(attempts, 1);
    assert.equal(control.message, "");
    assert.equal(control.error, "");
});
