import assert from "node:assert/strict";
import { test } from "node:test";
import { directoryFiles, type DirectoryHandle } from "../../../../src/data/filesystem/directory.ts";

test("a failed write aborts its stream and does not report success", async () => {
    let aborted = false;
    let closed = false;
    const directory = {
        getFileHandle: async () => ({
            createWritable: async () => ({
                write: async () => {
                    throw new Error("Disk full");
                },
                close: async () => {
                    closed = true;
                },
                abort: async () => {
                    aborted = true;
                },
            }),
        }),
    } as unknown as DirectoryHandle;
    const files = directoryFiles(directory);
    await assert.rejects(files.write("backup.json.gz", new Blob(["backup"])), /Disk full/);
    assert.equal(closed, false);
    assert.equal(aborted, true);
});
