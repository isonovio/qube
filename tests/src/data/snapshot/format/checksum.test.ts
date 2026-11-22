import assert from "node:assert/strict";
import { test } from "node:test";
import { canonical, checksum } from "../../../../../src/data/snapshot/format/checksum.ts";

test("canonical JSON and SHA-256 remain compatible with existing checksums", () => {
    assert.equal(canonical({ b: 2, a: 1, absent: undefined }), '{"a":1,"b":2}');
    assert.equal(checksum({ b: 2, a: 1 }), "43258cff783fe7036d8a43033f830adfc60ec037382473548ac742b888292777");
});

test("undefined and sparse array elements hash as null, while undefined object properties are omitted", () => {
    assert.equal(canonical([undefined]), "[null]");
    assert.equal(canonical(new Array(2)), "[null,null]");
    // eslint-disable-next-line no-sparse-arrays
    assert.equal(canonical({ absent: undefined, nested: [undefined, , { absent: undefined }] }), '{"nested":[null,null,{}]}');
    assert.equal(checksum([undefined]), checksum([null]));
    assert.notEqual(checksum([undefined]), checksum([]));
});

test("JSON transformations are applied before canonical key ordering", () => {
    const source = {
        date: new Date("2026-11-15T12:00:00.000Z"),
        numbers: [NaN, Infinity, -Infinity, -0],
        boxed: new Number(42),
        custom: {
            toJSON() {
                return { z: 2, a: 1 };
            },
        },
        omitted: () => 1,
        array: [Symbol("ignored"), () => 1],
    };
    const encoded = JSON.parse(JSON.stringify(source));
    assert.equal(canonical(source), canonical(encoded));
    assert.equal(checksum(source), checksum(encoded));
    assert.equal(canonical(source.custom), '{"a":1,"z":2}');
    assert.equal(canonical({ "2": 2, "10": 10 }), '{"10":10,"2":2}');
});

test("values with no JSON representation fail explicitly", () => {
    for (const value of [undefined, Symbol("unsupported"), () => 1]) assert.throws(() => canonical(value), /JSON representation/);
    assert.throws(() => canonical(1n), TypeError);
    const cyclic: { self?: unknown } = {};
    cyclic.self = cyclic;
    assert.throws(() => canonical(cyclic), TypeError);
});
