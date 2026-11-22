import { type ActionControl, type Control, type ControlGroup, text } from "#src/app/contracts/controls.ts";
import { action } from "#src/app/contracts/controls.ts";
import type { ItemView } from "#src/app/contracts/library.ts";
import type { ItemActions } from "#src/app/controls/items/state.svelte.ts";
import { stateWording } from "#src/app/presentation/queue/items/states.ts";
import { selectedItemsFilter } from "#src/app/services/library/filters/selected.ts";
import { filterItems } from "#src/app/services/library/queries/items.ts";
import { createOperation, failureMessage, isRunning, type OperationState } from "#src/app/services/operations/operation.svelte.ts";
import type { ItemKey, ItemState } from "#src/data/models/item.ts";
import { itemKey } from "#src/data/models/item.ts";

const bulkStates = ["watched", "watch_later", "ignored", "unwatched"] as const;

export interface SelectionController {
    readonly selecting: boolean;
    readonly selected: ReadonlySet<ItemKey>;
    readonly state: OperationState;
    readonly controls: ControlGroup;
    reset(): void;
    toggle(key: ItemKey): void;
}

export function createSelectionController(records: () => readonly ItemView[], items: Pick<ItemActions, "pending" | "updateStateMany">): SelectionController {
    let selecting = $state(false);
    let keys = $state<ItemKey[]>([]);
    const operation = createOperation();
    const saving = $derived(isRunning(operation.state));
    const visible = $derived(new Set(records().map((record) => itemKey(record.identity))));
    const selected = $derived(new Set(filterItems(records(), selectedItemsFilter(new Set(keys))).map((record) => itemKey(record.identity))));
    function reset(): void {
        selecting = false;
        keys = [];
        operation.clear();
    }
    async function apply(state: ItemState): Promise<void> {
        if (items.pending.length || !selected.size) return;
        const applied = await operation.run(() => items.updateStateMany([...selected], state), "Could not update selected videos.");
        if (applied) keys = [];
    }
    function toggleMode(): void {
        selecting = !selecting;
        keys = [];
        operation.clear();
    }

    function modeAction(): ActionControl {
        return action("mode", selecting ? "Done" : "Multiselect", toggleMode, { available: !saving, selected: selecting });
    }

    function selectionControls(): Control[] {
        const canApply = !saving && !items.pending.length && selected.size > 0;
        return [
            action("all", "Select all", () => void (keys = [...visible]), { available: !saving && visible.size > 0 }),
            action("clear", "Clear selection", () => void (keys = []), { available: !saving && selected.size > 0 }),
            text("count", `${selected.size} selected`),
            ...bulkStates.map((state) => action(state, stateWording[state].bulk, () => apply(state), { available: canApply })),
        ];
    }

    return {
        reset,
        toggle(key: ItemKey): void {
            if (!saving) keys = selected.has(key) ? [...selected].filter((value) => value !== key) : [...selected, key];
        },
        get selecting() {
            return selecting;
        },
        get selected() {
            return selected;
        },
        get state() {
            return operation.state;
        },
        get controls(): ControlGroup {
            return {
                id: "Queue selection",
                error: failureMessage(operation.state),
                controls: [modeAction(), ...(selecting ? selectionControls() : []), ...(saving ? [text("saving", "Saving…")] : [])],
            };
        },
    };
}
