import type { ActionControl, ControlGroup } from "#src/app/contracts/controls.ts";
import { action } from "#src/app/contracts/controls.ts";
import type { CategoryControl } from "#src/app/controls/categories/control.svelte.ts";
import { failureMessage, isRunning } from "#src/app/services/operations/operation.svelte.ts";
import type { FeedCategory } from "#src/data/models/feed-category.ts";

export function categoryAction(
    category: FeedCategory | null,
    selected: string | null | undefined,
    select: (id: string | null) => void,
    control: CategoryControl,
    busy: boolean,
): ActionControl {
    const id = category?.id ?? null;
    const available = !busy && !isRunning(control.state);
    const state = { available, selected: selected === id };
    if (!category) return action("unassigned", "Unassigned", () => select(null), state);
    const actions = [
        action(`rename:${category.id}`, "Rename", () => control.startRename(category), { available, title: `Rename ${category.name}` }),
        action(`remove:${category.id}`, "Remove", () => control.remove(category), { available, title: `Remove ${category.name}` }),
    ];
    return action(category.id, category.name, () => select(category.id), { ...state, actions });
}

function renameGroup(control: CategoryControl, name: string, available: boolean): ControlGroup {
    return {
        id: "rename-category",
        controls: [
            { kind: "input", id: "rename-category", label: "Rename category", value: name, available, change: control.draftRename, submit: control.rename },
            action("rename", "Save", control.rename, { available }),
            action("cancel", "Cancel", control.cancelRename, { available: !isRunning(control.state) }),
        ],
    };
}

export function categoryEditorGroups(control: CategoryControl, busy: boolean): [ControlGroup, ...ControlGroup[]] {
    const available = !busy && !isRunning(control.state);
    const create: ControlGroup = {
        id: "create-category",
        error: failureMessage(control.state),
        controls: [
            {
                kind: "input",
                id: "new-category",
                label: "New category",
                placeholder: "New category",
                value: control.newName,
                available,
                change: control.draft,
                submit: control.create,
            },
            action("save-category", "Save", control.create, { available: available && !!control.newName.trim() }),
        ],
    };
    return control.renaming ? [create, renameGroup(control, control.renaming.name, available)] : [create];
}
