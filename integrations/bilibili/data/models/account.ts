import * as z from "zod/mini";

import { type AccountIdentity, type AccountKey, accountKey, type AccountStatus } from "#src/data/models/account.ts";
import { feedKeySchema } from "#src/data/models/feed.ts";

import { historyCursorSchema } from "./history-cursor.ts";
import { integrationId } from "./integration.ts";
import { count, strings, time } from "./schema.ts";

export function accountIdentity(id: string): AccountIdentity {
    return { integration: integrationId, id };
}
export function bilibiliAccountKey(id: string): AccountKey {
    return accountKey(accountIdentity(id));
}
export const followingsStatusSchema = z.looseObject({ feedIds: z.array(feedKeySchema), fetchedAt: time });
export type FollowingsStatus = z.infer<typeof followingsStatusSchema>;
export const historyStatusSchema = z.looseObject({ latestViewedAt: time, cursor: z.nullable(historyCursorSchema), seenCursors: strings, pages: count, stopReason: z.string() });
export type HistoryStatus = z.infer<typeof historyStatusSchema>;
export const dynamicsCoverageSchema = z.looseObject({ startAt: count, endAt: count, olderOffset: z.nullable(z.string()) });
export type DynamicsCoverage = z.infer<typeof dynamicsCoverageSchema>;
export const dynamicsUpdateSchema = z.looseObject({
    mode: z.enum(["recent", "older"]),
    endAt: count,
    targetAt: count,
    oldestAt: count,
    offset: z.nullable(z.string()),
    seenOffsets: strings,
});
export type DynamicsUpdate = z.infer<typeof dynamicsUpdateSchema>;
export const dynamicsStatusSchema = z.looseObject({ coverage: z.nullable(dynamicsCoverageSchema), pending: z.nullable(dynamicsUpdateSchema) });
export type DynamicsStatus = z.infer<typeof dynamicsStatusSchema>;
export const accountStatusSchema = z.looseObject({
    revision: z.optional(count),
    followings: z.optional(followingsStatusSchema),
    history: z.optional(historyStatusSchema),
    dynamics: z.optional(dynamicsStatusSchema),
});
export type PersistedBilibiliAccountStatus = z.infer<typeof accountStatusSchema>;
export type BilibiliAccountStatus = PersistedBilibiliAccountStatus & {
    [K in keyof typeof accountStatusSchema.shape]-?: NonNullable<PersistedBilibiliAccountStatus[K]>;
};

export function normalizeAccountStatus(status: AccountStatus): BilibiliAccountStatus {
    const current = status as PersistedBilibiliAccountStatus;
    return {
        ...status,
        revision: current.revision ?? 0,
        followings: current.followings ?? { feedIds: [], fetchedAt: null },
        history: current.history ?? { latestViewedAt: null, cursor: null, seenCursors: [], pages: 0, stopReason: "" },
        dynamics: current.dynamics ?? { coverage: null, pending: null },
    };
}
