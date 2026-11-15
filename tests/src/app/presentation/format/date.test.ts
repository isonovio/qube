import assert from "node:assert/strict";
import { test } from "node:test";
import { formatDateTime } from "../../../../../src/app/presentation/format/date.ts";

test("dates use local calendar fields with fixed-width 24-hour formatting", () => {
    assert.equal(
        formatDateTime(new Date(2026, 0, 2, 0, 4, 5).getTime()),
        "2026-01-02 00:04:05",
    );
    assert.equal(
        formatDateTime(new Date(2026, 10, 13, 23, 59, 8).getTime()),
        "2026-11-13 23:59:08",
    );
});
