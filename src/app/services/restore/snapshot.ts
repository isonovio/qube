import type { Storage } from "../../../data/library/access.ts";
import type { SnapshotValidator } from "../../../data/snapshot/library/restore.ts";
import type { RestoreCandidate } from "../../contracts/restore.ts";
import { decodeSnapshot } from "../../../data/snapshot/format/codec.ts";
import { prepareRestore } from "../../../data/snapshot/library/prepare.ts";
import { restoreSnapshot } from "../../../data/snapshot/library/apply.ts";

export async function prepareSnapshotRestore(file: Blob, storage: Pick<Storage, "replace">, validators: readonly SnapshotValidator[]): Promise<RestoreCandidate> {
    const snapshot = await decodeSnapshot(file);
    const { preview } = prepareRestore(snapshot, validators);
    return { preview, restore: () => restoreSnapshot(storage, snapshot, validators) };
}
