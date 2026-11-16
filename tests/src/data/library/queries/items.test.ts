import assert from "node:assert/strict";
import { test } from "node:test";
import { itemStates } from "../../../../../src/data/models/item.ts";
import { countStatuses } from "../../../../../src/data/library/queries/items.ts";

test("status counts use only the supplied in-memory records and leave them unchanged", () => {
    const items = Object.freeze(itemStates.map((state) => Object.freeze({ identity: { integration: "example", id: state }, metadata: null, status: { state } })));
    assert.deepEqual(countStatuses({ items }), { all: 4, watched: 1, watch_later: 1, ignored: 1, unwatched: 1 });
    assert.deepEqual(countStatuses({ items: [] }), { all: 0, watched: 0, watch_later: 0, ignored: 0, unwatched: 0 });
    assert.deepEqual(
        items.map((item) => item.status.state),
        [...itemStates],
    );
});
