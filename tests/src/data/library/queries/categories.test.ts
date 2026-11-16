import assert from "node:assert/strict";
import { test } from "node:test";
import { categoryById, sortedCategories } from "../../../../../src/data/library/queries/categories.ts";

test("category queries retain records and sort a copy without mutating the library", () => {
    const a = Object.freeze({ id: "a", name: "Same" });
    const b = Object.freeze({ id: "b", name: "Same" });
    const library = Object.freeze({ categories: Object.freeze([b, a]) });
    assert.equal(categoryById(library, "a"), a);
    assert.equal(categoryById(library, "missing"), null);
    assert.equal(categoryById(library, null), null);
    assert.deepEqual(sortedCategories(library), [a, b]);
    assert.deepEqual(library.categories, [b, a]);
    assert.equal(sortedCategories(library)[0], a);
});
