import { createOperation, type OperationState } from "#src/app/services/operations/operation.svelte.ts";
import { addCategory, removeCategory, renameCategory } from "#src/data/library/updates/category.ts";
import type { LibraryWriter } from "#src/data/library/updates/records.ts";
import type { FeedCategory } from "#src/data/models/feed-category.ts";

export interface CategoryControl {
    // The name being typed for a new category.
    readonly newName: string;
    // The category being renamed, with the name as typed so far.
    readonly renaming: { readonly id: string; readonly name: string } | null;
    // Creating, renaming and removing share one operation.
    readonly state: OperationState;
    draft(name: string): void;
    create(): Promise<void>;
    startRename(category: FeedCategory): void;
    draftRename(name: string): void;
    rename(): Promise<void>;
    cancelRename(): void;
    remove(category: FeedCategory): Promise<void>;
}

export function createCategoryControl(library: LibraryWriter): CategoryControl {
    let newName = $state("");
    let renaming = $state.raw<{ id: string; name: string } | null>(null);
    const operation = createOperation();

    function confirmedRemoval(category: FeedCategory): boolean {
        return window.confirm(`Remove category "${category.name}"? Its feeds will become Unassigned. No feeds or videos will be deleted.`);
    }

    return {
        get newName() {
            return newName;
        },
        get renaming() {
            return renaming;
        },
        get state() {
            return operation.state;
        },
        draft(name) {
            newName = name;
        },
        async create() {
            const created = await operation.run(async () => void (await addCategory(library, newName)), "Could not save category.");
            if (created) newName = "";
        },
        startRename(category) {
            renaming = { id: category.id, name: category.name };
            operation.clear();
        },
        draftRename(name) {
            if (renaming) renaming = { ...renaming, name };
        },
        async rename() {
            const target = renaming;
            if (!target) return;
            const renamed = await operation.run(() => renameCategory(library, target.id, target.name), "Could not save category.");
            if (renamed) renaming = null;
        },
        cancelRename() {
            renaming = null;
        },
        async remove(category) {
            if (operation.state.phase === "running" || !confirmedRemoval(category)) return;
            const removed = await operation.run(() => removeCategory(library, category.id), "Could not remove category.");
            if (removed && renaming?.id === category.id) renaming = null;
        },
    };
}
