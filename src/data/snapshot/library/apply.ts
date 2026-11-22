import type { Storage } from "#src/data/library/access.ts";

import { prepareRestore } from "./prepare.ts";
import type { SnapshotValidator } from "./restore.ts";

export async function restoreSnapshot(storage: Pick<Storage, "replace">, value: unknown, validators: readonly SnapshotValidator[]): Promise<void> {
    const prepared = prepareRestore(value, validators);
    await storage.replace(prepared.records);
}
