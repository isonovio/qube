import assert from "node:assert/strict";
import { test } from "node:test";

import { createRestoreControl, restoreFailure, restoreSelection } from "#src/app/controls/restore/control.svelte.ts";
import { createJobs } from "#src/app/services/jobs/state.svelte.ts";
import { chooseFile } from "#src/data/filesystem/file.ts";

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
        createJobs(),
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
    assert.equal(control.state.phase, "ready");
    assert.equal(restoreSelection(control.state)?.candidate.preview.items, 10);
    assert.equal(restoreSelection(control.state)?.name, "snapshot.json.gz");
    assert.equal(writes, 0);
    assert.equal(removed, 1);
    await control.restore();
    assert.equal(writes, 0);
    control.cancel();
    assert.deepEqual(control.state, { phase: "idle" });
    choose = false;
    await control.select();
    assert.equal(prepared, 1);
    assert.deepEqual(control.state, { phase: "idle" });
    choose = true;
    await control.select();
    confirmed = true;
    fail = true;
    await control.restore();
    assert.equal(control.state.phase, "ready");
    assert.equal(restoreFailure(control.state), "Commit failed");
    assert.equal(reloads, 0);
    fail = false;
    await control.restore();
    assert.equal(reloads, 1);
    assert.deepEqual(control.state, { phase: "idle" });
    control.dispose();
    await control.select();
    assert.equal(prepared, 2);
});

test("a failed preparation is reported, a dismissed picker is not, and disposal during preparation leaves nothing behind", async () => {
    let outcome: () => Promise<null> = async () => {
        throw new Error("Backup is invalid");
    };
    const control = createRestoreControl(
        createJobs(),
        () => outcome(),
        () => assert.fail("must not reload"),
    );
    await control.select();
    assert.deepEqual(control.state, { phase: "failed", message: "Backup is invalid" });
    assert.equal(restoreFailure(control.state), "Backup is invalid");
    outcome = async () => {
        throw new DOMException("dismissed", "AbortError");
    };
    await control.select();
    assert.deepEqual(control.state, { phase: "idle" });
    let release!: () => void;
    outcome = () => new Promise((_resolve, reject) => (release = () => reject(new Error("late failure"))));
    const pending = control.select();
    assert.equal(control.state.phase, "preparing");
    control.dispose();
    release();
    await pending;
    assert.deepEqual(control.state, { phase: "idle" });
});
