import assert from "node:assert/strict";
import { test } from "node:test";
import { normalizeAccount } from "../../../../integrations/bilibili/apis/account.ts";

test("account normalization retains only identity and optional display name", () => {
    assert.deepEqual(
        normalizeAccount({
            code: 0,
            data: { isLogin: true, mid: 123, uname: "Example", money: 42 },
        }),
        { id: "123", name: "Example" },
    );
    assert.deepEqual(
        normalizeAccount({ code: 0, data: { isLogin: true, mid: 123 } }),
        { id: "123", name: null },
    );
});

test("unverified, logged-out, and malformed accounts cannot identify history", () => {
    for (const payload of [
        { code: -101 },
        { code: 0, data: { isLogin: false } },
    ]) {
        assert.throws(() => normalizeAccount(payload), /Sign in/);
    }
    for (const mid of [
        undefined,
        null,
        "123",
        0,
        -1,
        1.5,
        Number.MAX_SAFE_INTEGER + 1,
    ]) {
        assert.throws(
            () => normalizeAccount({ code: 0, data: { isLogin: true, mid } }),
            /invalid account identity/,
        );
    }
    assert.throws(
        () => normalizeAccount({ code: 0, data: { mid: 123 } }),
        /invalid account identity/,
    );
    assert.throws(() => normalizeAccount({ code: -412 }), /Could not verify/);
    assert.throws(() => normalizeAccount(null), /Could not verify/);
});
