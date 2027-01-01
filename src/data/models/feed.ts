import * as z from "zod/mini";

import { type Identity, identityKey, identitySchema } from "./identity.ts";

export type FeedIdentity = Identity;

export const feedKeySchema = z.string().check(z.minLength(1)).brand<"FeedKey">();
export type FeedKey = z.infer<typeof feedKeySchema>;

export function feedKey(identity: FeedIdentity): FeedKey {
    return identityKey(identity) as FeedKey;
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

export type AppFeedRecord<M = FeedMetadata, S extends FeedStatus = FeedStatus> = { identity: FeedIdentity; metadata: M; status: S };

export const feedPriorities = [1, 2, 3, 4, 5, 6, 7] as const;
export type FeedPriority = (typeof feedPriorities)[number];

export function isFeedPriority(value: number): value is FeedPriority {
    return (feedPriorities as readonly number[]).includes(value);
}

export function createFeedStatus(): FeedStatus {
    return { metadataFetchedAt: null, followed: false, priority: null, categoryId: null };
}
