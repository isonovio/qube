import assert from "node:assert/strict";
import { test } from "node:test";

import type { ActionControl, Control } from "#src/app/contracts/controls.ts";
import type { ItemView } from "#src/app/contracts/library.ts";
import { createSelectionController } from "#src/app/presentation/queue/selection.svelte.ts";
import { type ItemKey, itemKey, type ItemState } from "#src/data/models/item.ts";

function item(id: string): ItemView {
    return {
        identity: { integration: "example", id },
        metadata: { title: id, url: "", thumbnailUrl: null, publishedAt: null },
        status: { state: "unwatched" },
        feeds: [],
        sortTime: null,
        playback: { segments: [], watched: null, total: null },
    };
}

function summary(controls: readonly Control[]): string[] {
    return controls.map((control) =>
        control.kind === "action" ? `${control.id}:${control.label}:${control.available}` : control.kind === "text" ? `${control.id}:${control.text}` : control.id,
    );
}

function run(controls: readonly Control[], id: string): void | Promise<void> {
    return (controls.find((control) => control.id === id) as ActionControl).run();
}

test("selection controls follow the mode, the selection and a bulk update in flight", async () => {
    const records = [item("a"), item("b")];
    const updates: [ItemKey[], ItemState][] = [];
    let release!: () => void;
    let fail = false;
    const items = {
        pending: [] as ItemKey[],
        updateStateMany: (keys: ItemKey[], state: ItemState) =>
            new Promise<void>((resolve, reject) => {
                updates.push([keys, state]);
                release = () => (fail ? reject(new Error("Update failed")) : resolve());
            }),
    };
    const selection = createSelectionController(() => records, items);
    assert.deepEqual(summary(selection.controls.controls), ["mode:Multiselect:true"]);
    assert.equal(selection.controls.id, "Queue selection");

    void run(selection.controls.controls, "mode");
    assert.deepEqual(summary(selection.controls.controls), [
        "mode:Done:true",
        "all:Select all:true",
        "clear:Clear selection:false",
        "count:0 selected",
        "watched:Mark Watched:false",
        "watch_later:Watch Later:false",
        "ignored:Ignore:false",
        "unwatched:Unset Status:false",
    ]);
    void run(selection.controls.controls, "all");
    assert.deepEqual(summary(selection.controls.controls).slice(2, 5), ["clear:Clear selection:true", "count:2 selected", "watched:Mark Watched:true"]);
    selection.toggle(itemKey(records[1]!.identity));
    assert.equal(selection.selected.size, 1);

    fail = true;
    const failing = run(selection.controls.controls, "watched");
    assert.deepEqual(summary(selection.controls.controls), [
        "mode:Done:false",
        "all:Select all:false",
        "clear:Clear selection:false",
        "count:1 selected",
        "watched:Mark Watched:false",
        "watch_later:Watch Later:false",
        "ignored:Ignore:false",
        "unwatched:Unset Status:false",
        "saving:Saving…",
    ]);
    release();
    await failing;
    assert.equal(selection.controls.error, "Update failed");
    assert.equal(selection.selected.size, 1);

    fail = false;
    const applying = run(selection.controls.controls, "unwatched");
    release();
    await applying;
    assert.deepEqual(updates.at(-1), [[itemKey(records[0]!.identity)], "unwatched"]);
    assert.equal(selection.selected.size, 0);
    assert.equal(selection.controls.error, "");

    void run(selection.controls.controls, "all");
    void run(selection.controls.controls, "clear");
    assert.equal(selection.selected.size, 0);
    void run(selection.controls.controls, "mode");
    assert.equal(selection.selecting, false);
});
