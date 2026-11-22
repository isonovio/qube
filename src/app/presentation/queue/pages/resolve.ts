import type { FeedView } from "#src/app/contracts/library.ts";
import { orderFeeds } from "#src/app/queries/feeds.ts";
import { followedFeedsFilter, type ItemFilter } from "#src/app/queries/items.ts";
import { categoryById } from "#src/data/library/queries/categories.ts";
import { feedByKey, followedFeeds } from "#src/data/library/queries/feeds.ts";
import { type FeedKey, feedKey } from "#src/data/models/feed.ts";
import type { FeedCategory } from "#src/data/models/feed-category.ts";

import type { QueuePage } from "./page.ts";

export interface PageLibrary {
    feeds: readonly FeedView[];
    categories: readonly FeedCategory[];
}
export type PageSection = { kind: "feed"; feed: FeedView } | { kind: "members"; feeds: readonly FeedView[] };
export interface ResolvedPage {
    filter: ItemFilter;
    title: string;
    url?: string;
    thumbnailUrl?: string | null;
    sections: readonly PageSection[];
}

function resolvePriority({ feeds }: PageLibrary, priority: number | null): ResolvedPage {
    return {
        title: priority === null ? "Unassigned" : `Priority ${priority}`,
        filter: followedFeedsFilter(feeds, (feed) => feed.status.priority === priority),
        sections: [],
    };
}

function resolveCategory({ feeds, categories }: PageLibrary, id: string | null): ResolvedPage | null {
    const category = categoryById({ categories }, id);
    if (id !== null && !category) return null;
    const inCategory = (feed: FeedView) => feed.status.categoryId === id;
    return {
        title: category?.name ?? "Unassigned",
        filter: followedFeedsFilter(feeds, inCategory),
        sections: [{ kind: "members", feeds: orderFeeds(followedFeeds({ feeds }).filter(inCategory)) }],
    };
}

function resolveFeed({ feeds }: PageLibrary, key: FeedKey): ResolvedPage | null {
    const feed = feedByKey({ feeds }, key);
    if (!feed?.status.followed) return null;
    return {
        title: feed.metadata.name,
        url: feed.metadata.url,
        thumbnailUrl: feed.metadata.thumbnailUrl,
        filter: followedFeedsFilter(feeds, (candidate) => feedKey(candidate.identity) === key),
        sections: [{ kind: "feed", feed }],
    };
}

// null when the page no longer exists in the library: its category was removed or its feed is not followed.
export function resolvePage(page: QueuePage, library: PageLibrary): ResolvedPage | null {
    switch (page.kind) {
        case "all":
            return { title: "All followed feeds", filter: followedFeedsFilter(library.feeds), sections: [] };
        case "priority":
            return resolvePriority(library, page.priority);
        case "category":
            return resolveCategory(library, page.id);
        case "feed":
            return resolveFeed(library, page.key);
    }
}
