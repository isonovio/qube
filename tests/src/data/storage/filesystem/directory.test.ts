import assert from "node:assert/strict";
import { test } from "node:test";
import {
    directoryFiles,
    type BackupDirectory,
} from "../../../../../src/data/storage/filesystem/directory.ts";

test("lost folder permission stops before creating or writing backup files", async () => {
    let accessed = false;
    const directory = {
        queryPermission: async () => "prompt",
        getDirectoryHandle: async () => {
            accessed = true;
            throw new Error("Unexpected access");
        },
    } as unknown as BackupDirectory;
    await assert.rejects(directoryFiles(directory), /Reconnect/);
    assert.equal(accessed, false);
});

test("a failed write aborts its stream and does not report success", async () => {
    let aborted = false;
    let closed = false;
    const directory = {
        queryPermission: async () => "granted",
        getDirectoryHandle: async () => ({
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
        }),
    } as unknown as BackupDirectory;
    const files = await directoryFiles(directory);
    await assert.rejects(
        files.write("backup.json.gz", new Blob(["backup"])),
        /Disk full/,
    );
    assert.equal(closed, false);
    assert.equal(aborted, true);
});
