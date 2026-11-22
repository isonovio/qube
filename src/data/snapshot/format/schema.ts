import * as z from "zod/mini";
import { collections } from "../models/record.ts";

export const snapshotFileSchema = z.looseObject({
    checksum: z.string(),
    payload: z.looseObject({
        format: z.literal("qube-backup"),
        version: z.literal([1, 2, 3, 4, 5, 6]),
        chainId: z.string().check(z.regex(/^[a-f0-9-]{36}$/)),
        sequence: z.int().check(z.gte(1)),
        createdAt: z.int().check(z.gte(0)),
        kind: z.enum(["snapshot", "increment"]),
        previousChecksum: z.nullable(z.string()),
        records: z.array(
            z.looseObject({
                collection: z.enum(collections),
                id: z.string().check(z.minLength(1)),
                value: z.unknown().check(z.refine((value) => value !== undefined)),
            }),
        ),
        deleted: z.array(z.string()),
    }),
});
