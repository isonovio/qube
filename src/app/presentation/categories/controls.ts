import type { ActionControl, ControlGroup } from "#src/app/contracts/controls.ts";
import { action } from "#src/app/contracts/controls.ts";
import type { CategoryControl } from "#src/app/controls/categories/control.svelte.ts";
import type { FeedCategory } from "#src/data/models/feed-category.ts";

export function categoryAction(
    category: FeedCategory | null,
    selected: string | null | undefined,
    select: (id: string | null) => void,
    control: CategoryControl,
    busy: boolean,
): ActionControl {
    const id = category?.id ?? null;
    const available = !busy && !control.saving;
    return {
        ...action(id ?? "unassigned", category?.name ?? "Unassigned", () => select(id), available, selected === id),
        ...(category
            ? {
                  actions: [
                      { ...action(`rename:${id}`, "Rename", () => control.edit(category), available), title: `Rename ${category.name}` },
                      { ...action(`remove:${id}`, "Remove", () => control.remove(category.id), available), title: `Remove ${category.name}` },
                  ],
              }
            : {}),
    };
}

export function categoryEditorGroups(control: CategoryControl, busy: boolean): [ControlGroup, ...ControlGroup[]] {
    const available = !busy && !control.saving;
    const groups: [ControlGroup, ...ControlGroup[]] = [
        {
            id: "create-category",
            error: control.error,
            controls: [
                {
                    kind: "input",
                    id: "new-category",
                    label: "New category",
                    placeholder: "New category",
                    value: control.newName,
                    available,
                    change: (value) => {
                        control.newName = value;
                    },
                    submit: () => control.save(),
                },
                action("save-category", "Save", () => control.save(), available && !!control.newName.trim()),
            ],
        },
    ];
    const editing = control.editing;
    if (editing)
        groups.push({
            id: "rename-category",
            controls: [
                {
                    kind: "input",
                    id: "rename-category",
                    label: "Rename category",
                    value: editing.name,
                    available,
                    change: (value) => {
                        editing.name = value;
                    },
                    submit: () => control.save(true),
                },
                action("rename", "Save", () => control.save(true), available),
                action("cancel", "Cancel", control.cancel, !control.saving),
            ],
        });
    return groups;
}
