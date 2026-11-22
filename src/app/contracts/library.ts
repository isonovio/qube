import type { FeedCategory } from "../../data/models/feed-category.ts";
import type { ItemMetadata, ItemStatusView } from "./item.ts";
import type { ItemIdentity } from "../../data/models/item.ts";
import type { FeedIdentity, FeedMetadata, FeedStatus } from "../../data/models/feed.ts";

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
    status: ItemStatusView;
    feeds: { id: string; name: string }[];
    sortTime: number | null;
    // Whole-item duration; null when the integration cannot establish it.
    duration(): number | null;
}

export interface LibraryView {
    readonly items: readonly ItemView[];
    readonly feeds: readonly FeedView[];
    readonly categories: readonly FeedCategory[];
    readonly loading: boolean;
    readonly error: string;
}
