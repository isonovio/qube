import * as z from "zod/mini";

import { snapshotRecordSchema } from "./record.ts";

export const snapshotVersion = 6;

export const snapshotPayloadSchema = z.looseObject({
    format: z.literal("qube-backup"),
    version: z.literal([1, 2, 3, 4, 5, 6]),
    chainId: z.string().check(z.regex(/^[a-f0-9-]{36}$/)),
    sequence: z.int().check(z.gte(1)),
    createdAt: z.int().check(z.gte(0)),
    kind: z.enum(["snapshot", "increment"]),
    previousChecksum: z.nullable(z.string()),
    records: z.array(snapshotRecordSchema),
    deleted: z.array(z.string()),
});
export type SnapshotPayload = z.infer<typeof snapshotPayloadSchema>;

export const snapshotFileSchema = z.looseObject({ checksum: z.string(), payload: snapshotPayloadSchema });
export type SnapshotFile = z.infer<typeof snapshotFileSchema>;

export type SnapshotHead = {
    chainId: string;
    sequence: number;
    checksum: string;
    hashes: Record<string, string>;
};
export type SnapshotResult = { file: SnapshotFile; hashes: Record<string, string> };
