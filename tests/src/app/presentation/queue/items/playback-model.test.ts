import assert from "node:assert/strict";
import { test } from "node:test";
import { createPlaybackViewModel } from "../../../../../../src/app/presentation/queue/items/playback-model.ts";
import type { PlaybackView } from "../../../../../../src/app/contracts/playback.ts";

test("shared playback rendering formats the supplied projection without recomputing it or mutating it", () => {
    const view: PlaybackView = {
        segments: [
            { id: "first", position: 2, total: 120, watched: 30, fraction: 0.25 },
            { id: "second", position: 3, total: 60, watched: 15, fraction: 0.25 },
        ],
        watched: 45,
        total: 180,
    };
    const original = structuredClone(view);
    const model = createPlaybackViewModel(view)!;
    assert.equal(model.text, "0:45 / 3:00");
    assert.deepEqual(model.segments, [
        { id: "first", label: "Part 2", weight: 120, fraction: 0.25, text: "0:30 / 2:00 recorded" },
        { id: "second", label: "Part 3", weight: 60, fraction: 0.25, text: "0:15 / 1:00 recorded" },
    ]);
    assert.deepEqual(view, original);
});

test("unknown whole-item totals and watched time are not inferred from visible segments", () => {
    const view: PlaybackView = {
        segments: [{ id: "part", position: 1, total: 120, watched: 30, fraction: 0.25 }],
        watched: null,
        total: null,
    };
    assert.equal(createPlaybackViewModel(view)?.text, "— / —");
    assert.equal(createPlaybackViewModel(view)?.segments[0]?.fraction, 0.25);
    assert.equal(createPlaybackViewModel({ ...view, watched: 30 })?.text, "0:30 / —");
});

test("unknown or zero segment durations use equal widths and unknown progress remains visible", () => {
    const view: PlaybackView = {
        segments: [
            { id: "zero", position: 1, total: 0, watched: 0, fraction: null },
            { id: "unknown", position: 2, total: null, watched: null, fraction: null },
            { id: "known", position: 3, total: 120, watched: 30, fraction: 0.25 },
        ],
        watched: null,
        total: null,
    };
    const playback = createPlaybackViewModel(view)!;
    assert.deepEqual(
        playback.segments.map((part) => part.weight),
        [1, 1, 1],
    );
    assert.deepEqual(
        playback.segments.map((part) => part.fraction),
        [null, null, 0.25],
    );
    assert.equal(playback.segments[0]!.text, "Progress unknown");
    assert.equal(createPlaybackViewModel({ segments: [], watched: null, total: null }), null);
});
