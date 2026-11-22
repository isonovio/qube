import type { RestoreCandidate, RestoreSelection } from "#src/app/contracts/restore.ts";
import { chooseFile } from "#src/data/filesystem/file.ts";
import type { Storage } from "#src/data/library/access.ts";
import { decodeSnapshot } from "#src/data/snapshot/format/codec.ts";
import { restoreSnapshot } from "#src/data/snapshot/library/apply.ts";
import { prepareRestore } from "#src/data/snapshot/library/prepare.ts";
import type { SnapshotValidator } from "#src/data/snapshot/library/restore.ts";

export async function prepareSnapshotRestore(file: Blob, storage: Pick<Storage, "replace">, validators: readonly SnapshotValidator[]): Promise<RestoreCandidate> {
    const snapshot = await decodeSnapshot(file);
    const { preview } = prepareRestore(snapshot, validators);
    return { preview, restore: () => restoreSnapshot(storage, snapshot, validators) };
}

export async function selectSnapshotRestore(storage: () => Promise<Storage>, validators: readonly SnapshotValidator[]): Promise<RestoreSelection | null> {
    const file = await chooseFile(".json.gz,.gz");
    return file ? { name: file.name, candidate: await prepareSnapshotRestore(file, await storage(), validators) } : null;
}
