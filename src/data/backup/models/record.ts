export const collections = ["accountRecords", "feedRecords", "itemRecords", "items", "itemStatuses", "feeds", "feedStatuses", "categories", "accounts", "accountStatuses"] as const;
export type Collection = (typeof collections)[number];
export type BackupRecord = {
    collection: Collection;
    id: string;
    value: unknown;
};
export function recordKey(record: Pick<BackupRecord, "collection" | "id">): string {
    return JSON.stringify([record.collection, record.id]);
}
