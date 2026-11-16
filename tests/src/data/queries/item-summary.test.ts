import assert from "node:assert/strict";
import { test } from "node:test";
import { summarizeItem } from "../../../../src/data/queries/item-summary.ts";
import { itemRecord } from "../fixtures.ts";
import type { ItemView } from "../../../../src/data/models/library.ts";

test("shared cards need only minimal parts and positions; view calculations never mutate their input", () => {
    const record = itemRecord("same-id", "another-integration");
    record.metadata.parts = [
        { position: 1, duration: 120 },
        { position: 2, duration: 60 },
    ];
    record.status.parts = [{ position: 30 }, { position: 15 }];
    const original = structuredClone(record);
    const view: ItemView = { ...record, feeds: [], sortTime: null, duration: () => 180 };
    assert.equal(summarizeItem(view).summary.playback?.text, "0:45 / 3:00");
    assert.deepEqual(
        summarizeItem(view).summary.playback?.segments.map((part) => part.fraction),
        [0.25, 0.25],
    );
    assert.deepEqual(record, original);
    assert.equal("summary" in record, false);
    record.status.state = "watched";
    assert.equal(summarizeItem(view).summary.playback?.segments[0]?.fraction, 0.25);
});

test("unknown total duration is not replaced by a sum of visible parts", () => {
    const record = itemRecord();
    record.metadata.parts = [{ duration: 120, position: 1 }];
    record.status.parts = [{ position: 30 }];
    const view: ItemView = { ...record, feeds: [], sortTime: null, duration: () => null };
    assert.equal(summarizeItem(view).summary.playback?.text, "0:30 / —");
    assert.equal(summarizeItem(view).summary.playback?.segments[0]?.fraction, 0.25);
});

test("missing or invalid playback positions remain unknown and zero duration keeps its segment visible", () => {
    const record = itemRecord();
    record.metadata.parts = [
        { duration: 0, position: 1 },
        { duration: 120, position: 2 },
    ];
    record.status.parts = [{ position: 0 }, { position: 150 }];
    const view: ItemView = { ...record, feeds: [], sortTime: null, duration: () => 120 };
    const playback = summarizeItem(view).summary.playback!;
    assert.equal(playback.text, "— / 2:00");
    assert.deepEqual(
        playback.segments.map((part) => part.fraction),
        [null, null],
    );
    assert.deepEqual(
        playback.segments.map((part) => part.weight),
        [1, 1],
    );
    record.status.parts = [];
    assert.equal(summarizeItem(view).summary.playback?.segments[1]?.fraction, null);
});
