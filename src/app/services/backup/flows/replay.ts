import type { DirectoryFiles } from "../../../../data/filesystem/access.ts";
import { snapshotVersion, type SnapshotFile } from "../../../../data/snapshot/models/file.ts";
import { parseFilename } from "../../../../data/snapshot/format/filename.ts";
import { decodeSnapshot } from "../../../../data/snapshot/format/codec.ts";
import { replayChain } from "../../../../data/snapshot/arithmetic/replay.ts";
import { createSnapshot } from "../../../../data/snapshot/arithmetic/snapshot.ts";

export async function readRecoverySnapshot(files: Pick<DirectoryFiles, "names" | "read">): Promise<SnapshotFile> {
    const chains = new Map<string, { name: string; sequence: number }[]>();
    for (const name of await files.names()) {
        const parsed = parseFilename(name);
        if (!parsed) continue;
        const entries = chains.get(parsed.chainId) ?? [];
        entries.push({ name, sequence: parsed.sequence });
        chains.set(parsed.chainId, entries);
    }
    async function read(name: string): Promise<SnapshotFile> {
        const file = await decodeSnapshot(await files.read(name));
        const parsed = parseFilename(name)!;
        if (parsed.chainId !== file.payload.chainId || parsed.sequence !== file.payload.sequence) throw new Error(`Backup filename does not match its contents: ${name}`);
        return file;
    }
    const heads: { file: SnapshotFile; entries: { name: string; sequence: number }[] }[] = [];
    for (const entries of chains.values()) {
        entries.sort((a, b) => b.sequence - a.sequence);
        heads.push({ file: await read(entries[0]!.name), entries });
    }
    heads.sort((a, b) => b.file.payload.createdAt - a.file.payload.createdAt);
    const latest = heads[0];
    if (!latest) throw new Error("No Qube backup files found in this folder.");
    if (heads[1]?.file.payload.createdAt === latest.file.payload.createdAt)
        throw new Error("Multiple backup chains have the same latest time. Keep the intended chain in a separate recovery folder.");
    const chain = [latest.file];
    for (const entry of latest.entries.slice(1)) {
        if (chain.at(-1)!.payload.kind === "snapshot") break;
        chain.push(await read(entry.name));
    }
    if (chain.some((file) => file.payload.version !== snapshotVersion)) throw new Error("This backup record format is not supported for recovery.");
    const records = replayChain(chain.reverse());
    const head = latest.file.payload;
    return createSnapshot(records, head.chainId, head.sequence, head.createdAt).file;
}
