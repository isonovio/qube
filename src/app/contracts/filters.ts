import type { FeedView, ItemView } from "./library.ts";
import type { FeedCategory } from "../../data/models/feed-category.ts";
import type { ActionControl } from "./controls.ts";

export interface ItemFilter {
    matches(item: ItemView): boolean;
}

export interface FilterLibrary {
    feeds: readonly FeedView[];
    categories: readonly FeedCategory[];
}
export type ScopeSection = { kind: "feed"; feed: FeedView } | { kind: "members"; feeds: FeedView[] };
export interface ResolvedFilter {
    scope: ItemFilter;
    title: string;
    url?: string;
    thumbnailUrl?: string | null;
    sections: readonly ScopeSection[];
}
export interface QueueFilter {
    id: string;
    resolve(library: FilterLibrary): ResolvedFilter | null;
    fallback(): QueueFilter;
}
export interface FilterEntry {
    action: ActionControl;
    count: number;
}
export interface FilterGroup {
    id: string;
    title: string;
    columns: number;
    filters: readonly FilterEntry[];
    emptyText?: string;
}
