import { setFeedPreferences } from "../../../data/updates/feed.ts";
import { libraryStorage } from "../../services/storage/library.ts";

export function createFeedControls() {
    let savingPriority = $state(false);
    let savingCategory = $state(false);
    let error = $state("");
    async function assignPriority(
        feedId: string,
        priority: number | null,
    ): Promise<void> {
        if (savingPriority) return;
        savingPriority = true;
        error = "";
        try {
            await setFeedPreferences(await libraryStorage(), {
                feedId,
                priority,
            });
        } catch (cause) {
            error =
                cause instanceof Error
                    ? cause.message
                    : "Could not update priority.";
        } finally {
            savingPriority = false;
        }
    }

    async function assignCategory(
        feedId: string,
        categoryId: string | null,
    ): Promise<void> {
        if (savingCategory) return;
        savingCategory = true;
        error = "";
        try {
            await setFeedPreferences(await libraryStorage(), {
                feedId,
                categoryId,
            });
        } catch (cause) {
            error =
                cause instanceof Error
                    ? cause.message
                    : "Could not assign category.";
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
