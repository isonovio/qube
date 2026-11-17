import assert from "node:assert/strict";
import { test } from "node:test";
import { createPlaybackViewModel } from "../../../../../../src/app/presentation/queue/items/playback-model.ts";
import { itemRecord } from "../../../../data/fixtures.ts";
import type { ItemView } from "../../../../../../src/app/contracts/library.ts";

function itemView(record: ReturnType<typeof itemRecord>, duration: number | null): ItemView {
    return {
        ...record,
        metadata: { ...record.metadata, parts: () => record.metadata.parts },
        status: { ...record.status, parts: () => record.status.parts },
        feeds: [],
        sortTime: null,
        duration: () => duration,
    };
}

test("shared cards need only minimal parts and positions; view calculations never mutate their input", () => {
    const record = itemRecord("same-id", "another-integration");
    record.metadata.parts = [
        { position: 1, duration: 120 },
        { position: 2, duration: 60 },
    ];
    record.status.parts = [{ position: 30 }, { position: 15 }];
    const original = structuredClone(record);
    const view = itemView(record, 180);
    assert.equal(createPlaybackViewModel(view)?.text, "0:45 / 3:00");
    assert.deepEqual(
        createPlaybackViewModel(view)?.segments.map((part) => part.fraction),
        [0.25, 0.25],
    );
    assert.deepEqual(record, original);
    assert.equal("summary" in record, false);
    record.status.state = "watched";
    assert.equal(createPlaybackViewModel(view)?.segments[0]?.fraction, 0.25);
});

test("unknown total duration is not replaced by a sum of visible parts", () => {
    const record = itemRecord();
    record.metadata.parts = [{ duration: 120, position: 1 }];
    record.status.parts = [{ position: 30 }];
    const view = itemView(record, null);
    assert.equal(createPlaybackViewModel(view)?.text, "0:30 / —");
    assert.equal(createPlaybackViewModel(view)?.segments[0]?.fraction, 0.25);
});

test("missing or invalid playback positions remain unknown and zero duration keeps its segment visible", () => {
    const record = itemRecord();
    record.metadata.parts = [
        { duration: 0, position: 1 },
        { duration: 120, position: 2 },
    ];
    record.status.parts = [{ position: 0 }, { position: 150 }];
    const view = itemView(record, 120);
    const playback = createPlaybackViewModel(view)!;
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
    assert.equal(createPlaybackViewModel(view)?.segments[1]?.fraction, null);
});
