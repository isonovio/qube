import type { LibraryFeed } from "../../data/models/library.ts";
import type { FeedCategory } from "../../data/models/feed-category.ts";
import type { ItemFilter } from "../../data/queries/filters.ts";
import type { ActionControl } from "./controls.ts";

export interface FilterLibrary {
    feeds: readonly LibraryFeed[];
    categories: readonly FeedCategory[];
}
export type ScopeSection = { kind: "feed"; feed: LibraryFeed } | { kind: "members"; feeds: LibraryFeed[] };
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
