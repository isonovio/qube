import { chooseFile } from "../../../../../src/data/filesystem/file.ts";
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
const { createRestoreControl } = await import("../../../../../src/app/controls/restore/control.svelte.ts");
hooks.deregister();

test("restore selection, cancellation, confirmation and retry keep writes explicit and reload only after success", async (context) => {
    let choose = true;
    let confirmed = false;
    let removed = 0;
    class Input extends EventTarget {
        files = [new File(["data"], "snapshot.json.gz")];
        click() {
            this.dispatchEvent(new Event(choose ? "change" : "cancel"));
        }
        remove() {
            removed++;
        }
    }
    const globals = ["document", "window"] as const;
    const previous = globals.map((name) => Object.getOwnPropertyDescriptor(globalThis, name));
    Object.defineProperty(globalThis, "document", { configurable: true, value: { createElement: () => new Input(), body: { append() {} } } });
    Object.defineProperty(globalThis, "window", { configurable: true, value: { confirm: () => confirmed } });
    context.after(() =>
        globals.forEach((name, index) => {
            if (previous[index]) Object.defineProperty(globalThis, name, previous[index]!);
            else Reflect.deleteProperty(globalThis, name);
        }),
    );
    let prepared = 0;
    let writes = 0;
    let reloads = 0;
    let fail = false;
    const control = createRestoreControl(
        async () => {
            const file = await chooseFile(".gz");
            if (!file) return null;
            prepared++;
            return {
                name: file.name,
                candidate: {
                    preview: { createdAt: 100, items: 10, feeds: 2, accounts: 1, categories: 0 },
                    async restore() {
                        writes++;
                        if (fail) throw new Error("Commit failed");
                    },
                },
            };
        },
        () => {
            reloads++;
        },
    );
    context.after(control.dispose);
    await control.select();
    assert.equal(control.preview?.items, 10);
    assert.equal(control.preview?.name, "snapshot.json.gz");
    assert.equal(writes, 0);
    assert.equal(removed, 1);
    await control.restore();
    assert.equal(writes, 0);
    control.cancel();
    assert.equal(control.preview, null);
    choose = false;
    await control.select();
    assert.equal(prepared, 1);
    assert.equal(control.error, "");
    choose = true;
    await control.select();
    confirmed = true;
    fail = true;
    await control.restore();
    assert.equal(control.error, "Commit failed");
    assert.equal(reloads, 0);
    assert.notEqual(control.preview, null);
    fail = false;
    await control.restore();
    assert.equal(reloads, 1);
    assert.equal(control.preview, null);
    assert.equal(control.error, "");
    control.dispose();
    await control.select();
    assert.equal(prepared, 2);
});
