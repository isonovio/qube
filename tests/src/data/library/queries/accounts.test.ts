import assert from "node:assert/strict";
import { test } from "node:test";
import { accountByIdentity } from "../../../../../src/data/library/queries/accounts.ts";

test("account queries are synchronous and distinguish integration identities", () => {
    const identity = { integration: "first", id: "one" };
    const record = Object.freeze({ identity, metadata: { name: "One" }, status: {} });
    const library = Object.freeze({ accounts: Object.freeze([record]) });
    assert.equal(accountByIdentity(library, identity), record);
    assert.equal(accountByIdentity(library, { integration: "second", id: "one" }), null);
    assert.equal(accountByIdentity(library, { integration: "first", id: "two" }), null);
    assert.equal(accountByIdentity({ accounts: [] }, identity), null);
});
