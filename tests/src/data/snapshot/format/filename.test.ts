import assert from "node:assert/strict";
import { test } from "node:test";
import { filename, parseFilename } from "../../../../../src/data/snapshot/format/filename.ts";
import { chain, snapshot } from "../../../app/services/backup/fixtures.ts";

test("backup filenames round-trip their chain and sequence and unrelated names are ignored", () => {
    assert.deepEqual(parseFilename(filename(snapshot().file.payload)), { chainId: chain, sequence: 1 });
    for (const name of ["notes.txt", `qube-${chain}-1.json.gz`, `qube-${chain}-000000000001.json.gz.extra`, "../backup.json.gz"]) assert.equal(parseFilename(name), null);
});
