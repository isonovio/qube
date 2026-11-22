import assert from "node:assert/strict";
import { test } from "node:test";

import { imageUrl, isBvid, secondsToTime } from "#integrations/bilibili/api/schemas/fields.ts";

test("image addresses are upgraded to https and anything else is dropped", () => {
    assert.equal(imageUrl("//i0.hdslb.com/a.jpg"), "https://i0.hdslb.com/a.jpg");
    assert.equal(imageUrl("http://i0.hdslb.com/a.jpg"), "https://i0.hdslb.com/a.jpg");
    assert.equal(imageUrl("https://i0.hdslb.com/a.jpg"), "https://i0.hdslb.com/a.jpg");
    for (const value of ["javascript:alert(1)", "i0.hdslb.com/a.jpg", "", null, undefined, 5]) assert.equal(imageUrl(value), null);
});

test("Unix seconds become milliseconds from numbers and decimal strings, and implausible values become null", () => {
    assert.equal(secondsToTime(100), 100000);
    assert.equal(secondsToTime("1794697207"), 1794697207000);
    for (const value of [0, -1, 1.5, 8.64e12 + 1, "12.5", "abc", null, undefined]) assert.equal(secondsToTime(value), null);
});

test("video identifiers start with BV and contain only letters and digits", () => {
    assert.equal(isBvid("BV1CxxX6xEfb"), true);
    for (const value of ["", "BV", "av123", "BV1/..", "../BV1"]) assert.equal(isBvid(value), false);
});
