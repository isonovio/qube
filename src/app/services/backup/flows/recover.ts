import type { RestoreCandidate } from "#src/app/services/restore/candidate.ts";
import type { DirectoryFiles } from "#src/data/filesystem/access.ts";
import type { Storage } from "#src/data/library/access.ts";
import { restoreSnapshot } from "#src/data/snapshot/library/apply.ts";
import { prepareRestore } from "#src/data/snapshot/library/prepare.ts";
import type { SnapshotValidator } from "#src/data/snapshot/library/restore.ts";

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
