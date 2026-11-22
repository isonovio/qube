import assert from "node:assert/strict";
import { test } from "node:test";
import { formatDuration } from "../../../../../src/app/presentation/format/duration.ts";
test("duration labels cover seconds, minutes, hours, and unknown values", () => {
    assert.equal(formatDuration(0), "0:00");
    assert.equal(formatDuration(65.9), "1:05");
    assert.equal(formatDuration(3661), "1:01:01");
    assert.equal(formatDuration(null), "—");
    assert.equal(formatDuration(NaN), "—");
});
