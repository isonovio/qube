export interface Feed {
    id: string;
}

export interface FeedMetadata {
    url: string;
    name: string;
    thumbnailUrl: string | null;
}

export interface FeedUserState {
    feedId: string;
    followed: boolean;
    priority: number | null;
    categories: string[];
}

export function createFeedUserState(feed: Feed): FeedUserState {
    return { feedId: feed.id, followed: false, priority: null, categories: [] };
}
