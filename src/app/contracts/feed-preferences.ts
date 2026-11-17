export interface FeedPreferences {
    readonly savingPriority: boolean;
    readonly savingCategory: boolean;
    readonly error: string;
    assignPriority(feedId: string, priority: number | null): Promise<void>;
    assignCategory(feedId: string, categoryId: string | null): Promise<void>;
}
