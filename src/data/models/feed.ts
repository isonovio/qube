export interface FeedIdentity {
    integration: string;
    id: string;
}
export function feedKey(identity: FeedIdentity): string {
    return JSON.stringify([identity.integration, identity.id]);
}
export interface FeedMetadata {
    url: string;
    name: string;
    thumbnailUrl: string | null;
}
export interface FeedStatus {
    metadataFetchedAt: number | null;
    followed: boolean;
    priority: number | null;
    categoryId: string | null;
}
export interface AppFeedRecord<M = FeedMetadata, S extends FeedStatus = FeedStatus> {
    identity: FeedIdentity;
    metadata: M;
    status: S;
}
export function createFeedStatus(): FeedStatus {
    return { metadataFetchedAt: null, followed: false, priority: null, categoryId: null };
}
