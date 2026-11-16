import assert from "node:assert/strict";
import { test } from "node:test";
import { isKnownAccount } from "../../../../../src/data/library/queries/accounts.ts";

test("known-account queries are synchronous and distinguish integration identities", () => {
    const identity = { integration: "first", id: "one" };
    const record = Object.freeze({ identity, metadata: { name: "One" }, status: {} });
    const library = Object.freeze({ accounts: Object.freeze([record]) });
    assert.equal(isKnownAccount(library, identity), true);
    assert.equal(isKnownAccount(library, { integration: "second", id: "one" }), false);
    assert.equal(isKnownAccount(library, { integration: "first", id: "two" }), false);
    assert.equal(isKnownAccount({ accounts: [] }, identity), false);
});
