import assert from "node:assert/strict";
import { test } from "node:test";

import { accountByKey } from "#src/data/library/queries/accounts.ts";
import { accountKey } from "#src/data/models/account.ts";

test("account queries are synchronous and distinguish integration identities", () => {
    const identity = { integration: "first", id: "one" };
    const record = Object.freeze({ identity, metadata: { name: "One" }, status: {} });
    const library = Object.freeze({ accounts: Object.freeze([record]) });
    assert.equal(accountByKey(library, accountKey(identity)), record);
    assert.equal(accountByKey(library, accountKey({ integration: "second", id: "one" })), null);
    assert.equal(accountByKey(library, accountKey({ integration: "first", id: "two" })), null);
    assert.equal(accountByKey({ accounts: [] }, accountKey(identity)), null);
});
