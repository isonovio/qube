import assert from "node:assert/strict";
import { test } from "node:test";
import { prepareBackupDirectory } from "../../../../../src/app/services/backup/selection.ts";
import { backupErrorMessage } from "../../../../../src/app/services/backup/errors.ts";
import type { DirectoryHandle } from "../../../../../src/data/filesystem/directory.ts";
import { snapshot, chain } from "./fixtures.ts";
import { encodeSnapshot } from "../../../../../src/data/snapshot/format/codec.ts";

function directory(read: () => Promise<Blob>, same: () => Promise<boolean> = async () => true): DirectoryHandle {
    return {
        queryPermission: async () => "granted",
        isSameEntry: same,
        getDirectoryHandle: async () => ({ getFileHandle: async () => ({ getFile: read }) }),
    } as unknown as DirectoryHandle;
}
const missing = () => {
    throw new DOMException("Deleted", "NotFoundError");
};

test("explicit selection replaces a deleted handle and a missing checkpoint with a fresh chain", async () => {
    const plan = snapshot();
    const old = directory(async () => encodeSnapshot(plan.file));
    const previous = { directory: old, chainId: chain, checkpoint: plan.checkpoint, lastSavedAt: 100 };
    for (const selected of [
        directory(
            async () => new Blob(),
            async () => missing(),
        ),
        directory(async () => missing()),
    ]) {
        const next = await prepareBackupDirectory(selected, previous);
        assert.equal(next.directory, selected);
        assert.notEqual(next.chainId, chain);
        assert.equal(next.checkpoint, null);
        assert.equal(next.lastSavedAt, null);
    }
    assert.equal(previous.checkpoint, plan.checkpoint);
});

test("reselecting an intact destination preserves its chain and checkpoint", async () => {
    const plan = snapshot();
    const selected = directory(async () => encodeSnapshot(plan.file));
    const previous = { directory: selected, chainId: chain, checkpoint: plan.checkpoint, lastSavedAt: 100 };
    assert.deepEqual(await prepareBackupDirectory(selected, previous), previous);
});

test("an unavailable new destination or corrupted checkpoint cannot silently replace the saved state", async () => {
    const plan = snapshot();
    const selected = directory(async () => new Blob(["corrupt"]));
    const previous = { directory: selected, chainId: chain, checkpoint: plan.checkpoint, lastSavedAt: 100 };
    await assert.rejects(prepareBackupDirectory(selected, previous));
    const deleted = { ...selected, getDirectoryHandle: async () => missing() } as DirectoryHandle;
    await assert.rejects(prepareBackupDirectory(deleted, previous), { name: "NotFoundError" });
    const denied = { ...selected, queryPermission: async () => "denied" } as DirectoryHandle;
    await assert.rejects(prepareBackupDirectory(denied, previous), /Reconnect/);
    assert.match(backupErrorMessage(new DOMException("Deleted", "NotFoundError"), "Failed"), /Change folder/);
});
