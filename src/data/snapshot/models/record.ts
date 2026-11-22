import * as z from "zod/mini";

export const collections = ["accountRecords", "feedRecords", "itemRecords", "items", "itemStatuses", "feeds", "feedStatuses", "categories", "accounts", "accountStatuses"] as const;
export type Collection = (typeof collections)[number];

export const snapshotRecordSchema = z.looseObject({
    collection: z.enum(collections),
    id: z.string().check(z.minLength(1)),
    value: z.unknown().check(z.refine((value) => value !== undefined)),
});
export type SnapshotRecord = z.infer<typeof snapshotRecordSchema>;

export function recordKey(record: Pick<SnapshotRecord, "collection" | "id">): string {
    return JSON.stringify([record.collection, record.id]);
}
