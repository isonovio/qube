import type { FeedKey } from "#src/data/models/feed.ts";
export interface FeedPreferences {
    readonly savingPriority: boolean;
    readonly savingCategory: boolean;
    readonly error: string;
    assignPriority(key: FeedKey, priority: number | null): Promise<void>;
    assignCategory(key: FeedKey, categoryId: string | null): Promise<void>;
}
