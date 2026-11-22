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

test("Open backup folder browses the existing subfolder without creating, reading or changing files", async (context) => {
    const { browseBackupDirectory } = await import("../../../../../src/app/services/backup/directory.ts");
    const descriptor = Object.getOwnPropertyDescriptor(globalThis, "window");
    let calls = 0;
    let cancel = false;
    const folder = { name: "Qube backups", kind: "directory" } as FileSystemDirectoryHandle;
    const browser = {
        async showOpenFilePicker(options: { startIn: FileSystemDirectoryHandle; multiple: boolean }) {
            assert.equal(this, browser);
            assert.equal(options.startIn, folder);
            assert.equal(options.multiple, false);
            calls++;
            if (cancel) throw new DOMException("Cancelled", "AbortError");
            return [
                {
                    getFile() {
                        throw new Error("Browsing must not read the selected file");
                    },
                },
            ];
        },
    };
    Object.defineProperty(globalThis, "window", { configurable: true, value: browser });
    context.after(() => {
        if (descriptor) Object.defineProperty(globalThis, "window", descriptor);
        else Reflect.deleteProperty(globalThis, "window");
    });
    const directory = {
        async getDirectoryHandle(name: string, options?: unknown) {
            assert.equal(name, "Qube backups");
            assert.equal(options, undefined);
            return folder;
        },
    } as unknown as DirectoryHandle;
    await browseBackupDirectory(directory);
    cancel = true;
    await browseBackupDirectory(directory);
    assert.equal(calls, 2);
    const deleted = {
        async getDirectoryHandle() {
            throw new DOMException("Missing", "NotFoundError");
        },
    } as unknown as DirectoryHandle;
    await assert.rejects(browseBackupDirectory(deleted), { name: "NotFoundError" });
    assert.equal(calls, 2);
});
