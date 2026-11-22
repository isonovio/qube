import * as z from "zod/mini";

import { type ItemIdentity, type ItemKey, itemKey, itemStatusSchema } from "#src/data/models/item.ts";

import { creatorSchema } from "./feed.ts";
import { integrationId } from "./integration.ts";
import { count, id, positive, strings, time } from "./schema.ts";

export const playbackEvidenceSchema = z.looseObject({
    viewedAt: count,
    positionSeconds: time,
    durationSeconds: time,
    completionReported: z.boolean(),
    completionVerified: z.optional(z.boolean()),
    reportedPart: z.optional(z.nullable(positive)),
});
export type PlaybackEvidence = z.infer<typeof playbackEvidenceSchema>;

export const partMetadataSchema = z.looseObject({ cid: id, title: z.string(), position: positive, durationSeconds: time });
export type PartMetadata = z.infer<typeof partMetadataSchema>;
export const bilibiliPartSchema = z.looseObject({
    ...partMetadataSchema.shape,
    observation: z.looseObject({ active: z.boolean(), firstSeenAt: count, lastSeenAt: count, contentChangedAt: time }),
});
export type BilibiliPart = z.infer<typeof bilibiliPartSchema>;
export const partProgressSchema = z.looseObject({ latestPlayback: z.nullable(playbackEvidenceSchema), completedAt: time, reportedCompletedAt: time });
export type PartProgress = z.infer<typeof partProgressSchema>;
export const videoMetadataSchema = z.looseObject({
    url: z.string(),
    title: z.string(),
    thumbnailUrl: z.nullable(z.string()),
    publishedAt: time,
    activityAt: time,
    creators: z.array(creatorSchema),
    parts: z.looseObject({
        complete: z.boolean(),
        entries: z.array(bilibiliPartSchema),
    }),
    observation: z.looseObject({ firstSeenAt: count, fetchedAt: count, completeFetchedAt: time }),
});
export const videoStatusSchema = z.looseObject({
    ...itemStatusSchema.shape,
    playback: z.looseObject({
        parts: z.record(id, partProgressSchema),
        unattributed: z.nullable(playbackEvidenceSchema),
    }),
    knownPartIds: strings,
});
export type BilibiliVideoMetadata = z.infer<typeof videoMetadataSchema>;
export type BilibiliVideoStatus = z.infer<typeof videoStatusSchema>;

export function videoIdentity(bvid: string): ItemIdentity {
    return { integration: integrationId, id: bvid };
}

export function videoKey(bvid: string): ItemKey {
    return itemKey(videoIdentity(bvid));
}

export function videoUrl(bvid: string): string {
    return `https://www.bilibili.com/video/${encodeURIComponent(bvid)}/`;
}
