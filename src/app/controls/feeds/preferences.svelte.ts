import { setFeedPreferences } from "#src/data/library/updates/feed.ts";
import type { LibraryWriter } from "#src/data/library/updates/records.ts";
import type { FeedKey } from "#src/data/models/feed.ts";

export interface FeedPreferences {
    readonly savingPriority: boolean;
    readonly savingCategory: boolean;
    readonly error: string;
    assignPriority(key: FeedKey, priority: number | null): Promise<void>;
    assignCategory(key: FeedKey, categoryId: string | null): Promise<void>;
}

export function createFeedControls(library: LibraryWriter): FeedPreferences {
    let savingPriority = $state(false);
    let savingCategory = $state(false);
    let error = $state("");
    async function assignPriority(key: FeedKey, priority: number | null): Promise<void> {
        if (savingPriority) return;
        savingPriority = true;
        error = "";
        try {
            await setFeedPreferences(library, {
                key,
                priority,
            });
        } catch (cause) {
            error = cause instanceof Error ? cause.message : "Could not update priority.";
        } finally {
            savingPriority = false;
        }
    }

    async function assignCategory(key: FeedKey, categoryId: string | null): Promise<void> {
        if (savingCategory) return;
        savingCategory = true;
        error = "";
        try {
            await setFeedPreferences(library, {
                key,
                categoryId,
            });
        } catch (cause) {
            error = cause instanceof Error ? cause.message : "Could not assign category.";
        } finally {
            savingCategory = false;
        }
    }
    return {
        assignPriority,
        assignCategory,
        get savingPriority() {
            return savingPriority;
        },
        get savingCategory() {
            return savingCategory;
        },
        get error() {
            return error;
        },
    };
}
