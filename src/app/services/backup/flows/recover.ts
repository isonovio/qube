import type { DirectoryFiles } from "../../../../data/filesystem/access.ts";
import type { Storage } from "../../../../data/library/access.ts";
import type { SnapshotValidator } from "../../../../data/snapshot/library/restore.ts";
import type { RestoreCandidate } from "../../../contracts/restore.ts";
import { prepareRestore } from "../../../../data/snapshot/library/prepare.ts";
import { restoreSnapshot } from "../../../../data/snapshot/library/apply.ts";
import { readRecoverySnapshot } from "./replay.ts";

export async function prepareFolderRecovery(
    files: Pick<DirectoryFiles, "read" | "names">,
    storage: Pick<Storage, "replace">,
    validators: readonly SnapshotValidator[],
    connect: () => Promise<void>,
): Promise<RestoreCandidate> {
    const snapshot = await readRecoverySnapshot(files);
    const { preview } = prepareRestore(snapshot, validators);
    return {
        preview,
        async restore() {
            const current = await readRecoverySnapshot(files);
            if (current.checksum !== snapshot.checksum) throw new Error("Backup files changed after preview. Select the folder again.");
            await restoreSnapshot(storage, snapshot, validators);
            try {
                await connect();
            } catch {
                return { warning: "The library was restored, but the backup folder could not be connected. Qube will reload. Use Choose folder afterward to resume backups." };
            }
        },
    };
}
