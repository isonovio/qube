import { createOperation, type OperationState } from "#src/app/services/operations/operation.svelte.ts";
import { setFeedPreferences } from "#src/data/library/updates/feed.ts";
import type { LibraryWriter } from "#src/data/library/updates/records.ts";
import type { FeedKey } from "#src/data/models/feed.ts";

export interface FeedPreferences {
    readonly priority: OperationState;
    readonly category: OperationState;
    assignPriority(key: FeedKey, priority: number | null): Promise<void>;
    assignCategory(key: FeedKey, categoryId: string | null): Promise<void>;
}

export function createFeedControls(library: LibraryWriter): FeedPreferences {
    const priority = createOperation();
    const category = createOperation();

    return {
        get priority() {
            return priority.state;
        },
        get category() {
            return category.state;
        },
        async assignPriority(key, value) {
            await priority.run(() => setFeedPreferences(library, { key, priority: value }), "Could not update priority.");
        },
        async assignCategory(key, categoryId) {
            await category.run(() => setFeedPreferences(library, { key, categoryId }), "Could not assign category.");
        },
    };
}
