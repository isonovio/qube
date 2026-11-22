import type { ControlGroup } from "#src/app/contracts/controls.ts";
import { action } from "#src/app/contracts/controls.ts";
import type { ItemView } from "#src/app/contracts/library.ts";
import type { ItemActions } from "#src/app/controls/items/state.svelte.ts";
import { selectedItemsFilter } from "#src/app/services/library/filters/selected.ts";
import { filterItems } from "#src/app/services/library/queries/items.ts";
import { createOperation, failureMessage, isRunning, type OperationState } from "#src/app/services/operations/operation.svelte.ts";
import type { ItemKey, ItemState } from "#src/data/models/item.ts";
import { itemKey } from "#src/data/models/item.ts";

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
            const available = !saving && !items.pending.length && selected.size > 0;
            return {
                id: "Queue selection",
                error: failureMessage(operation.state),
                controls: [
                    action(
                        "mode",
                        selecting ? "Done" : "Multiselect",
                        () => {
                            selecting = !selecting;
                            keys = [];
                            operation.clear();
                        },
                        !saving,
                        selecting,
                    ),
                    ...(selecting
                        ? [
                              action(
                                  "all",
                                  "Select all",
                                  () => {
                                      keys = [...visible];
                                  },
                                  !saving && visible.size > 0,
                              ),
                              action(
                                  "clear",
                                  "Clear selection",
                                  () => {
                                      keys = [];
                                  },
                                  !saving && selected.size > 0,
                              ),
                              {
                                  kind: "text" as const,
                                  id: "count",
                                  text: `${selected.size} selected`,
                              },
                              ...(
                                  [
                                      {
                                          state: "watched",
                                          label: "Mark Watched",
                                      },
                                      {
                                          state: "watch_later",
                                          label: "Watch Later",
                                      },
                                      { state: "ignored", label: "Ignore" },
                                      {
                                          state: "unwatched",
                                          label: "Unset Status",
                                      },
                                  ] as const
                              ).map(({ state, label }) => action(state, label, () => apply(state), available)),
                          ]
                        : []),
                    ...(saving
                        ? [
                              {
                                  kind: "text" as const,
                                  id: "saving",
                                  text: "Saving…",
                              },
                          ]
                        : []),
                ],
            };
        },
    };
}
