import type { FeedCategory } from "../../../data/models/feed-category.ts";
import { createCategoryControl } from "../../controls/categories/control.svelte.ts";
import { action } from "../../contracts/controls.ts";
import type { CategoryViewModel, CategoryEntryViewModel } from "../../contracts/categories.ts";

export function createCategoryViewModel(
    categories: () => readonly FeedCategory[],
    selected: () => string | null | undefined,
    select: (id: string | null) => void,
    busy: () => boolean,
    counts?: () => Map<string | null, number>,
    hideEmpty: () => boolean = () => false,
): CategoryViewModel {
    const control = createCategoryControl(categories, busy);
    function entry(id: string | null, name: string): CategoryEntryViewModel {
        return {
            id: id ?? "unassigned",
            name,
            count: counts ? (counts().get(id) ?? 0) : undefined,
            select: action(id ?? "unassigned", name, () => select(id), !busy() && !control.saving, selected() === id),
        };
    }
    return {
        get entries() {
            return categories()
                .filter((category) => !hideEmpty() || (counts?.().get(category.id) ?? 0) > 0)
                .map((category) => ({
                    ...entry(category.id, category.name),
                    rename: action(`rename:${category.id}`, `Rename ${category.name}`, () => control.edit(category), !busy() && !control.saving),
                    remove: action(`remove:${category.id}`, `Remove ${category.name}`, () => control.remove(category.id), !busy() && !control.saving),
                }));
        },
        get unassigned() {
            return !hideEmpty() || (counts?.().get(null) ?? 0) > 0 ? entry(null, "Unassigned") : null;
        },
        get create(): CategoryViewModel["create"] {
            return {
                kind: "input",
                id: "new-category",
                label: "New category",
                placeholder: "New category",
                value: control.newName,
                available: !busy() && !control.saving,
                change: (value: string) => {
                    control.newName = value;
                },
                submit: () => control.save(),
            };
        },
        get save() {
            return action("save", "Save", () => control.save(), !busy() && !control.saving && !!control.newName.trim());
        },
        get editing(): CategoryViewModel["editing"] {
            const editing = control.editing;
            return editing
                ? {
                      input: {
                          kind: "input",
                          id: "rename-category",
                          label: "Rename category",
                          value: editing.name,
                          available: !control.saving,
                          change: (value: string) => {
                              editing.name = value;
                          },
                          submit: () => control.save(true),
                      },
                      save: action("rename", "Save", () => control.save(true), !control.saving),
                      cancel: action("cancel", "Cancel", control.cancel, !control.saving),
                  }
                : null;
        },
        get error() {
            return control.error;
        },
    };
}
