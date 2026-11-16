export type Checkpoint = {
    libraryRevision?: number;
    chainId: string;
    sequence: number;
    checksum: string;
    filename: string;
    snapshotSequence: number;
    snapshotDay: string;
    hashes: Record<string, string>;
};

export function backupDay(time: number): string {
    const date = new Date(time);
    return [date.getFullYear(), date.getMonth() + 1, date.getDate()].join("-");
}
