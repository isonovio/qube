import type { FeedIdentity, FeedKey, FeedMetadata, FeedStatus } from "#src/data/models/feed.ts";
import type { FeedCategory } from "#src/data/models/feed-category.ts";
import type { ItemIdentity, ItemStatus } from "#src/data/models/item.ts";

import type { ItemMetadata } from "./item.ts";
import type { PlaybackView } from "./playback.ts";

export interface FeedStatusView extends Pick<FeedStatus, "followed" | "priority" | "categoryId"> {
    itemsLoadState: "unsupported" | "not_started" | "partial" | "complete";
}

export interface FeedView {
    identity: FeedIdentity;
    metadata: FeedMetadata;
    status: FeedStatusView;
}

export interface ItemView {
    identity: ItemIdentity;
    metadata: ItemMetadata;
    status: ItemStatus;
    feeds: { key: FeedKey; name: string }[];
    sortTime: number | null;
    playback: PlaybackView;
}

export interface LibraryView {
    readonly items: readonly ItemView[];
    readonly feeds: readonly FeedView[];
    readonly categories: readonly FeedCategory[];
    readonly loading: boolean;
    readonly error: string;
}
