import * as z from "zod/mini";
import { itemStates } from "../models/item.ts";

export const identitySchema = z.looseObject({ integration: z.string().check(z.minLength(1)), id: z.string().check(z.minLength(1)) });
export const categorySchema = z.looseObject({ id: z.string().check(z.minLength(1)), name: z.string() });
export const feedMetadataSchema = z.looseObject({ name: z.string(), url: z.string(), thumbnailUrl: z.nullable(z.string()) });
export const itemRecordSchema = z.looseObject({ identity: identitySchema, metadata: z.unknown(), status: z.looseObject({ state: z.enum(itemStates) }) });
export const feedRecordSchema = z.looseObject({
    identity: identitySchema,
    metadata: feedMetadataSchema,
    status: z.looseObject({
        followed: z.boolean(),
        metadataFetchedAt: z.nullable(z.number()),
        priority: z.nullable(z.number()),
        categoryId: z.nullable(z.string()),
    }),
});
export const accountRecordSchema = z.looseObject({
    identity: identitySchema,
    metadata: z.looseObject({ name: z.nullable(z.string()) }),
    status: z.looseObject({}),
});
