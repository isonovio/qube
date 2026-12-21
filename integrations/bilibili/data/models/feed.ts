import * as z from "zod/mini";

import { type AppFeedRecord, type FeedIdentity, type FeedMetadata, feedMetadataSchema, type FeedStatus, feedStatusSchema } from "#src/data/models/feed.ts";
import { identitySchema } from "#src/data/models/identity.ts";
import { itemKeySchema } from "#src/data/models/item.ts";

import { integrationId } from "./integration.ts";
import { count, positive, time } from "./schema.ts";

export const creatorSchema = z.looseObject({ identity: identitySchema, metadata: feedMetadataSchema });
export type BilibiliCreator = z.infer<typeof creatorSchema>;
export const feedUploadCursorSchema = z.looseObject({ pageSize: positive, nextPage: z.nullable(positive), total: count, seenIds: z.array(itemKeySchema) });
export type FeedUploadCursor = z.infer<typeof feedUploadCursorSchema>;
export const feedUploadsStatusSchema = z.looseObject({
    revision: count,
    fetchedAt: time,
    headIds: z.nullable(z.array(itemKeySchema)),
    history: z.nullable(feedUploadCursorSchema),
});
export type FeedUploadsStatus = z.infer<typeof feedUploadsStatusSchema>;
export const bilibiliUpStatusSchema = z.looseObject({ ...feedStatusSchema.shape, uploads: z.optional(feedUploadsStatusSchema) });
export type PersistedBilibiliUpStatus = z.infer<typeof bilibiliUpStatusSchema>;
export type BilibiliUpStatus = PersistedBilibiliUpStatus & { uploads: FeedUploadsStatus };
export type BilibiliFeedRecord = AppFeedRecord<FeedMetadata, BilibiliUpStatus>;

export const uploadPageSize = 50;
const legacyUploadPageSize = 30;

export function createUploadsStatus(): FeedUploadsStatus {
    return { revision: 0, fetchedAt: null, headIds: null, history: null };
}
export function normalizeFeedStatus(status: FeedStatus): BilibiliUpStatus {
    const uploads = (status as PersistedBilibiliUpStatus).uploads ?? createUploadsStatus();
    const history = uploads.history && { ...uploads.history, pageSize: uploads.history.pageSize ?? legacyUploadPageSize };
    return { ...status, uploads: { ...uploads, history } };
}
export function creatorOf(feed: BilibiliCreator): BilibiliCreator {
    return { identity: feed.identity, metadata: feed.metadata };
}
export function bilibiliUp(mid: string, name: string, thumbnailUrl: string | null = null): BilibiliCreator {
    if (!mid || !name.trim()) throw new Error("Invalid Bilibili creator.");
    return { identity: upIdentity(mid), metadata: { url: `https://space.bilibili.com/${encodeURIComponent(mid)}`, name, thumbnailUrl } };
}
export function upIdentity(mid: string): FeedIdentity {
    return { integration: integrationId, id: mid };
}
