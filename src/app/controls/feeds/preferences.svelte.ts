import type { FeedPreferences } from "../../contracts/feed-preferences.ts";
import { setFeedPreferences } from "../../../data/library/updates/feed.ts";
import type { LibraryWriter } from "../../../data/library/updates/records.ts";

export function createFeedControls(library: LibraryWriter): FeedPreferences {
    let savingPriority = $state(false);
    let savingCategory = $state(false);
    let error = $state("");
    async function assignPriority(feedId: string, priority: number | null): Promise<void> {
        if (savingPriority) return;
        savingPriority = true;
        error = "";
        try {
            await setFeedPreferences(library, {
                feedId,
                priority,
            });
        } catch (cause) {
            error = cause instanceof Error ? cause.message : "Could not update priority.";
        } finally {
            savingPriority = false;
        }
    }

    async function assignCategory(feedId: string, categoryId: string | null): Promise<void> {
        if (savingCategory) return;
        savingCategory = true;
        error = "";
        try {
            await setFeedPreferences(library, {
                feedId,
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
