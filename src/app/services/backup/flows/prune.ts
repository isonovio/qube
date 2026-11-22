import type { DirectoryFiles } from "../../../../data/filesystem/access.ts";
import type { Checkpoint } from "../models/checkpoint.ts";
import { decodeSnapshot } from "../../../../data/snapshot/format/codec.ts";
import { filename, parseFilename } from "../../../../data/snapshot/format/filename.ts";
import { replayChain } from "../../../../data/snapshot/arithmetic/replay.ts";

export async function removeOldBackups(files: DirectoryFiles, checkpoint: Checkpoint): Promise<number> {
    const names = await files.names();
    const entries = names
        .flatMap((name) => {
            const parsed = parseFilename(name);
            return parsed?.chainId === checkpoint.chainId ? [{ name, sequence: parsed.sequence }] : [];
        })
        .sort((a, b) => a.sequence - b.sequence);
    const keep = entries.filter((entry) => entry.sequence >= checkpoint.snapshotSequence && entry.sequence <= checkpoint.sequence);
    const chain = [];
    for (const entry of keep) {
        const file = await decodeSnapshot(await files.read(entry.name));
        if (filename(file.payload) !== entry.name || file.payload.chainId !== checkpoint.chainId) throw new Error("Backup filename does not match its contents.");
        chain.push(file);
    }
    replayChain(chain);
    if (chain[0]?.payload.sequence !== checkpoint.snapshotSequence || chain.at(-1)?.checksum !== checkpoint.checksum) {
        throw new Error("The latest backup chain is incomplete. No old backups were removed.");
    }
    const old = entries.filter((entry) => entry.sequence < checkpoint.snapshotSequence);
    // Validate the entire deletion set before removing any files.
    for (const entry of old) {
        const file = await decodeSnapshot(await files.read(entry.name));
        if (filename(file.payload) !== entry.name || file.payload.chainId !== checkpoint.chainId) throw new Error("An older backup could not be verified. No files were removed.");
    }
    for (const entry of old) await files.remove(entry.name);
    return old.length;
}
