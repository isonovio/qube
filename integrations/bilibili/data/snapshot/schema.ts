import * as z from "zod/mini";
import { identitySchema, feedMetadataSchema } from "../../../../src/data/library/record-schema.ts";

const count = z.int().check(z.gte(0));
const positive = z.int().check(z.gte(1));
const time = z.nullable(z.number().check(z.gte(0)));
const id = z.string().check(z.minLength(1));
const strings = z.array(id);
const playback = z.looseObject({
    viewedAt: count,
    positionSeconds: time,
    durationSeconds: time,
    completionReported: z.boolean(),
    completionVerified: z.optional(z.boolean()),
    reportedPart: z.optional(z.nullable(positive)),
});
export const videoMetadataSchema = z.looseObject({
    url: z.string(),
    title: z.string(),
    thumbnailUrl: z.nullable(z.string()),
    publishedAt: time,
    activityAt: time,
    creators: z.array(z.looseObject({ identity: identitySchema, metadata: feedMetadataSchema })),
    parts: z.looseObject({
        complete: z.boolean(),
        entries: z.array(
            z.looseObject({
                cid: id,
                title: z.string(),
                position: positive,
                durationSeconds: time,
                observation: z.looseObject({ active: z.boolean(), firstSeenAt: count, lastSeenAt: count, contentChangedAt: time }),
            }),
        ),
    }),
    observation: z.looseObject({ firstSeenAt: count, fetchedAt: count, completeFetchedAt: time }),
});
export const videoStatusSchema = z.looseObject({
    playback: z.looseObject({
        parts: z.record(id, z.looseObject({ latestPlayback: z.nullable(playback), completedAt: time, reportedCompletedAt: time })),
        unattributed: z.nullable(playback),
    }),
    knownPartIds: strings,
});
export const feedStatusSchema = z.looseObject({
    uploads: z.optional(
        z.looseObject({
            revision: count,
            fetchedAt: time,
            headIds: z.nullable(strings),
            history: z.nullable(z.looseObject({ pageSize: positive, nextPage: z.nullable(positive), total: count, seenIds: strings })),
        }),
    ),
});
export const accountStatusSchema = z.looseObject({
    revision: z.optional(count),
    followings: z.optional(z.looseObject({ feedIds: strings, fetchedAt: time })),
    history: z.optional(
        z.looseObject({
            latestViewedAt: time,
            cursor: z.nullable(z.looseObject({ max: count, viewAt: count, business: z.string() })),
            seenCursors: strings,
            pages: count,
            stopReason: z.string(),
        }),
    ),
    dynamics: z.optional(
        z.looseObject({
            coverage: z.nullable(z.looseObject({ startAt: count, endAt: count, olderOffset: z.nullable(z.string()) })),
            pending: z.nullable(
                z.looseObject({
                    mode: z.enum(["recent", "older"]),
                    endAt: count,
                    targetAt: count,
                    oldestAt: count,
                    offset: z.nullable(z.string()),
                    seenOffsets: strings,
                }),
            ),
        }),
    ),
});
