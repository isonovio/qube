import { type AppFeedRecord, type FeedIdentity, type FeedMetadata, type FeedStatus } from "../../../../src/data/models/feed.ts";

export type BilibiliFeedRecord = AppFeedRecord<FeedMetadata, BilibiliUpStatus>;
export type BilibiliCreator = Pick<BilibiliFeedRecord, "identity" | "metadata">;
export interface FeedUploadCursor {
    pageSize: number;
    nextPage: number | null;
    total: number;
    seenIds: string[];
}
export interface FeedUploadsStatus {
    revision: number;
    fetchedAt: number | null;
    headIds: string[] | null;
    history: FeedUploadCursor | null;
}
export interface BilibiliUpStatus extends FeedStatus {
    uploads: FeedUploadsStatus;
}
export function createUploadsStatus(): FeedUploadsStatus {
    return { revision: 0, fetchedAt: null, headIds: null, history: null };
}
export function normalizeFeedStatus(status: FeedStatus): BilibiliUpStatus {
    return { ...status, uploads: (status as Partial<BilibiliUpStatus>).uploads ?? createUploadsStatus() };
}
export function bilibiliUp(mid: string, name: string, thumbnailUrl: string | null = null): BilibiliCreator {
    if (!mid || !name.trim()) throw new Error("Invalid Bilibili creator.");
    return { identity: upIdentity(mid), metadata: { url: `https://space.bilibili.com/${encodeURIComponent(mid)}`, name, thumbnailUrl } };
}
export function upIdentity(mid: string): FeedIdentity {
    return { integration: "bilibili", id: mid };
}
