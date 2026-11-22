import "fake-indexeddb/auto";
import assert from "node:assert/strict";
import { test } from "node:test";
import { deleteDB } from "idb";
import { disconnectBackupDirectory } from "../../../../../src/app/services/backup/service.ts";
import { loadBackupState, saveBackupState } from "../../../../../src/app/services/backup/indexeddb/state.ts";
import type { DirectoryHandle } from "../../../../../src/data/filesystem/directory.ts";
import { backupLockName } from "../../../../../src/app/services/backup/lock.ts";

test("disconnect waits for the backup lock then forgets connection state, including any in-flight save", async (context) => {
    await deleteDB("qube-backup");
    context.after(async () => {
        await deleteDB("qube-backup");
    });
    const previous = { directory: { name: "Backups", kind: "directory" } as DirectoryHandle, chainId: crypto.randomUUID(), checkpoint: null, lastSavedAt: 100 };
    await saveBackupState(previous);
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
        release = resolve;
    });
    const descriptor = Object.getOwnPropertyDescriptor(navigator, "locks");
    Object.defineProperty(navigator, "locks", {
        configurable: true,
        value: {
            async request(name: string, operation: () => Promise<void>) {
                assert.equal(name, backupLockName);
                await gate;
                await operation();
            },
        },
    });
    context.after(() => {
        if (descriptor) Object.defineProperty(navigator, "locks", descriptor);
        else Reflect.deleteProperty(navigator, "locks");
    });
    const disconnecting = disconnectBackupDirectory();
    assert.deepEqual(await loadBackupState(), previous);
    await saveBackupState({ ...previous, lastSavedAt: 200 });
    release();
    await disconnecting;
    assert.equal(await loadBackupState(), null);
    await disconnectBackupDirectory();
    assert.equal(await loadBackupState(), null);
});
