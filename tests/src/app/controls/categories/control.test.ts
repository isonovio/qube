import "fake-indexeddb/auto";

import assert from "node:assert/strict";
import { test } from "node:test";

import { deleteDB } from "idb";

import { createCategoryControl } from "#src/app/controls/categories/control.svelte.ts";
import { failureMessage } from "#src/app/services/operations/operation.svelte.ts";
import { openLibrary } from "#src/data/storage/indexeddb/open.ts";
import { createStorage } from "#src/data/storage/indexeddb/storage.ts";
import { testWriter } from "#tests/src/data/library/fixtures.ts";

test("categories are created, renamed and removed through one operation, keeping drafts when a save fails", async (context) => {
    const db = await openLibrary(`category-control-${crypto.randomUUID()}`);
    const previous = Object.getOwnPropertyDescriptor(globalThis, "window");
    let confirmed = false;
    Object.defineProperty(globalThis, "window", { configurable: true, value: { confirm: () => confirmed } });
    context.after(async () => {
        if (previous) Object.defineProperty(globalThis, "window", previous);
        else Reflect.deleteProperty(globalThis, "window");
        db.close();
        await deleteDB(db.name);
    });
    const storage = createStorage(db);
    const control = createCategoryControl(testWriter(storage));
    const names = async () => (await storage.snapshot()).categories.map((category) => category.name).sort();

    control.draft("  Science ");
    await control.create();
    assert.deepEqual(await names(), ["Science"]);
    assert.equal(control.newName, "");
    assert.deepEqual(control.state, { phase: "idle" });

    control.draft("science");
    await control.create();
    assert.equal(failureMessage(control.state), "A category with this name already exists.");
    assert.equal(control.newName, "science");

    const [science] = (await storage.snapshot()).categories;
    control.startRename(science!);
    control.draftRename("Physics");
    assert.deepEqual(control.renaming, { id: science!.id, name: "Physics" });
    await control.rename();
    assert.deepEqual(await names(), ["Physics"]);
    assert.equal(control.renaming, null);
    assert.deepEqual(control.state, { phase: "idle" });

    control.startRename(science!);
    await control.remove(science!);
    assert.deepEqual(await names(), ["Physics"]);
    assert.notEqual(control.renaming, null);
    confirmed = true;
    await control.remove(science!);
    assert.deepEqual(await names(), []);
    assert.equal(control.renaming, null);
});
