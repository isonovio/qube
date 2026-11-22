import * as z from "zod/mini";

import { type Identity, identitySchema } from "./identity.ts";

export type FeedIdentity = Identity;

export function feedKey(identity: FeedIdentity): string {
    return JSON.stringify([identity.integration, identity.id]);
}

export const feedMetadataSchema = z.looseObject({ name: z.string(), url: z.string(), thumbnailUrl: z.nullable(z.string()) });
export type FeedMetadata = z.infer<typeof feedMetadataSchema>;

export const feedStatusSchema = z.looseObject({
    followed: z.boolean(),
    metadataFetchedAt: z.nullable(z.number()),
    priority: z.nullable(z.number()),
    categoryId: z.nullable(z.string()),
});
export type FeedStatus = z.infer<typeof feedStatusSchema>;

export const feedRecordSchema = z.looseObject({ identity: identitySchema, metadata: feedMetadataSchema, status: feedStatusSchema });

export type AppFeedRecord<M = FeedMetadata, S extends FeedStatus = FeedStatus> = Pick<z.infer<typeof feedRecordSchema>, "identity"> & { metadata: M; status: S };

export function createFeedStatus(): FeedStatus {
    return { metadataFetchedAt: null, followed: false, priority: null, categoryId: null };
}
