export const collections = ["accountRecords", "feedRecords", "itemRecords", "items", "itemStatuses", "feeds", "feedStatuses", "categories", "accounts", "accountStatuses"] as const;
export type Collection = (typeof collections)[number];
export type SnapshotRecord = {
    collection: Collection;
    id: string;
    value: unknown;
};
export function recordKey(record: Pick<SnapshotRecord, "collection" | "id">): string {
    return JSON.stringify([record.collection, record.id]);
}
