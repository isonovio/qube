import {
    decodeBackup,
    encodeBackup,
    filename,
    prepareBackup,
    replayBackups,
    type BackupRecord,
    type Checkpoint,
} from "../../../data/backup/format.ts";

import type { BackupFiles } from "../../../data/storage/backup/access.ts";

export interface BackupAccess {
    files: BackupFiles;
    capture(): Promise<BackupRecord[]>;
    save(checkpoint: Checkpoint): Promise<void>;
    prepare?: (
        records: BackupRecord[],
        previous: Checkpoint | null,
        chainId: string,
        now: number,
    ) => Promise<ReturnType<typeof prepareBackup>>;
}

export async function writeBackup(
    access: BackupAccess,
    previous: Checkpoint | null,
    chainId: string,
    now: number,
): Promise<Checkpoint | null> {
    if (previous) {
        const head = await decodeBackup(
            await access.files.read(previous.filename),
        );
        if (
            head.checksum !== previous.checksum ||
            head.payload.chainId !== chainId ||
            head.payload.sequence !== previous.sequence
        ) {
            throw new Error(
                "The last backup file has changed. Choose a new backup folder to start a new set.",
            );
        }
    }
    const records = await access.capture();
    const prepared = access.prepare
        ? await access.prepare(records, previous, chainId, now)
        : prepareBackup(records, previous, chainId, now);
    if (!prepared) return previous;
    const { file, checkpoint } = prepared;
    await access.files.write(checkpoint.filename, await encodeBackup(file));
    const verified = await decodeBackup(
        await access.files.read(checkpoint.filename),
    );
    if (verified.checksum !== file.checksum)
        throw new Error("The written backup could not be verified.");
    await access.save(checkpoint);
    return checkpoint;
}

export async function removeOldBackups(
    files: BackupFiles,
    checkpoint: Checkpoint,
): Promise<number> {
    const names = await files.names();
    const own = new RegExp(
        `^qube-${checkpoint.chainId}-(\\d{12})\\.json\\.gz$`,
    );
    const entries = names
        .flatMap((name) => {
            const match = own.exec(name);
            return match ? [{ name, sequence: Number(match[1]) }] : [];
        })
        .sort((a, b) => a.sequence - b.sequence);
    const keep = entries.filter(
        (entry) =>
            entry.sequence >= checkpoint.snapshotSequence &&
            entry.sequence <= checkpoint.sequence,
    );
    const chain = [];
    for (const entry of keep) {
        const file = await decodeBackup(await files.read(entry.name));
        if (
            filename(file.payload) !== entry.name ||
            file.payload.chainId !== checkpoint.chainId
        )
            throw new Error("Backup filename does not match its contents.");
        chain.push(file);
    }
    replayBackups(chain);
    if (
        chain[0]?.payload.sequence !== checkpoint.snapshotSequence ||
        chain.at(-1)?.checksum !== checkpoint.checksum
    ) {
        throw new Error(
            "The latest backup chain is incomplete. No old backups were removed.",
        );
    }
    const old = entries.filter(
        (entry) => entry.sequence < checkpoint.snapshotSequence,
    );
    // Validate the entire deletion set before removing any files.
    for (const entry of old) {
        const file = await decodeBackup(await files.read(entry.name));
        if (
            filename(file.payload) !== entry.name ||
            file.payload.chainId !== checkpoint.chainId
        )
            throw new Error(
                "An older backup could not be verified. No files were removed.",
            );
    }
    for (const entry of old) await files.remove(entry.name);
    return old.length;
}
