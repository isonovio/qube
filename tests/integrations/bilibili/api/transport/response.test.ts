import assert from "node:assert/strict";
import { test } from "node:test";

import { responseData, unexpectedCode } from "#integrations/bilibili/api/transport/response.ts";

test("a successful response yields its data and any other code is described by the caller", () => {
    assert.deepEqual(
        responseData({ code: 0, data: { a: 1 } }, () => "unused"),
        { a: 1 },
    );
    assert.throws(() => responseData({ code: -101 }, (code) => `failed ${code}`), /failed -101/);
    assert.throws(() => responseData(null, (code) => `failed ${code}`), /failed null/);
    assert.throws(() => responseData({ code: "oops" }, (code) => `failed ${code}`), /failed null/);
    assert.equal(unexpectedCode(-412), "Bilibili returned error -412. Try again later.");
    assert.equal(unexpectedCode(null), "Unexpected Bilibili response.");
});
