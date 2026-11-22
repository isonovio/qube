import type { FeedCategory } from "#src/data/models/feed-category.ts";

export function categoryById(library: { readonly categories: readonly FeedCategory[] }, id: string | null): FeedCategory | null {
    return library.categories.find((category) => category.id === id) ?? null;
}

export function sortedCategories(library: { readonly categories: readonly FeedCategory[] }): FeedCategory[] {
    return library.categories.toSorted((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
}
