import type { FeedView } from "#src/app/contracts/library.ts";
import type { ItemFilter } from "#src/app/services/library/filters/item-filter.ts";
import type { FeedCategory } from "#src/data/models/feed-category.ts";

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
export interface QueuePage {
    id: string;
    resolve(library: PageLibrary): ResolvedPage | null;
    fallback(): QueuePage;
}
