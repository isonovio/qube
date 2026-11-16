import assert from "node:assert/strict";
import { test } from "node:test";
import { canonical, checksum } from "../../../../../src/data/backup/format/checksum.ts";

test("canonical JSON and SHA-256 remain compatible with existing checksums", () => {
    assert.equal(canonical({ b: 2, a: 1, absent: undefined }), '{"a":1,"b":2}');
    assert.equal(checksum({ b: 2, a: 1 }), "43258cff783fe7036d8a43033f830adfc60ec037382473548ac742b888292777");
});
