import type { FeedCategory } from "../../../data/models/feed-category.ts";
import { addCategory, renameCategory, removeCategory } from "../../../data/library/updates/category.ts";
import { libraryStorage } from "../../services/storage/connection.ts";

export interface CategoryControl {
    newName: string;
    readonly editing: { id: string; name: string } | null;
    readonly saving: boolean;
    readonly error: string;
    save(rename?: boolean): Promise<void>;
    remove(id: string): Promise<void>;
    edit(category: FeedCategory): void;
    cancel(): void;
}

export function createCategoryControl(categories: () => readonly FeedCategory[], isBusy: () => boolean): CategoryControl {
    let newName = $state("");
    let editing = $state<{ id: string; name: string } | null>(null);
    let saving = $state(false);
    let error = $state("");

    async function save(rename: boolean = false): Promise<void> {
        if (saving || isBusy() || (rename && !editing)) return;
        saving = true;
        error = "";
        try {
            const storage = await libraryStorage();
            if (rename && editing) {
                await renameCategory(storage, editing.id, editing.name);
                editing = null;
            } else {
                await addCategory(storage, newName);
                newName = "";
            }
        } catch (cause) {
            error = cause instanceof Error ? cause.message : "Could not save category.";
        } finally {
            saving = false;
        }
    }

    async function remove(id: string): Promise<void> {
        if (saving || isBusy()) return;
        const category = categories().find((category) => category.id === id);
        if (!category || !window.confirm(`Remove category "${category.name}"? Its feeds will become Unassigned. No feeds or videos will be deleted.`)) return;
        saving = true;
        error = "";
        try {
            await removeCategory(await libraryStorage(), id);
            if (editing?.id === id) editing = null;
        } catch (cause) {
            error = cause instanceof Error ? cause.message : "Could not remove category.";
        } finally {
            saving = false;
        }
    }

    return {
        save,
        remove,
        edit: (category: FeedCategory) => {
            editing = { id: category.id, name: category.name };
            error = "";
        },
        cancel: () => {
            editing = null;
        },
        get newName() {
            return newName;
        },
        set newName(value: string) {
            newName = value;
        },
        get editing() {
            return editing;
        },
        get saving() {
            return saving;
        },
        get error() {
            return error;
        },
    };
}
