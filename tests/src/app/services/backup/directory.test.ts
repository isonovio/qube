import assert from "node:assert/strict";
import { test } from "node:test";
import { openBackupFiles } from "../../../../../src/app/services/backup/directory.ts";
import type { DirectoryHandle } from "../../../../../src/data/filesystem/directory.ts";

test("lost folder permission stops before creating or writing backup files", async () => {
    let accessed = false;
    const directory = {
        queryPermission: async () => "prompt",
        getDirectoryHandle: async () => {
            accessed = true;
            throw new Error("Unexpected access");
        },
    } as unknown as DirectoryHandle;
    await assert.rejects(openBackupFiles(directory), /Reconnect/);
    assert.equal(accessed, false);
});

test("automatic backup opens its established subfolder before writing", async () => {
    const calls: unknown[] = [];
    const folder = {
        getFileHandle: async (name: string, options: unknown) => {
            calls.push([name, options]);
            return { createWritable: async () => ({ write: async () => {}, close: async () => {} }) };
        },
    };
    const directory = {
        queryPermission: async () => "granted",
        getDirectoryHandle: async (name: string, options: unknown) => {
            calls.push([name, options]);
            return folder;
        },
    } as unknown as DirectoryHandle;
    await (await openBackupFiles(directory)).write("snapshot.json.gz", new Blob(["snapshot"]));
    assert.deepEqual(calls, [
        ["Qube backups", { create: true }],
        ["snapshot.json.gz", { create: true }],
    ]);
});
