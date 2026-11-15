import type { LibraryItem } from "../../../data/models/library.ts";
import type { ItemState } from "../../../data/models/item.ts";
import { action, type ControlGroup } from "../../contracts/controls.ts";

export function createSelection(
    records: () => readonly LibraryItem[],
    pending: () => readonly string[],
    update: (ids: string[], state: ItemState) => Promise<void>,
) {
    let selecting = $state(false);
    let ids = $state<string[]>([]);
    let saving = $state(false);
    let error = $state("");
    const visible = $derived(
        new Set(records().map((record) => record.item.id)),
    );
    const selected = $derived(new Set(ids.filter((id) => visible.has(id))));
    function reset(): void {
        selecting = false;
        ids = [];
        error = "";
    }
    async function apply(state: ItemState): Promise<void> {
        if (saving || pending().length || !selected.size) return;
        saving = true;
        error = "";
        try {
            await update([...selected], state);
            ids = [];
        } catch (cause) {
            error =
                cause instanceof Error
                    ? cause.message
                    : "Could not update selected videos.";
        } finally {
            saving = false;
        }
    }
    return {
        reset,
        toggle(id: string): void {
            if (!saving)
                ids = selected.has(id)
                    ? [...selected].filter((value) => value !== id)
                    : [...selected, id];
        },
        get selecting() {
            return selecting;
        },
        get selected() {
            return selected;
        },
        get saving() {
            return saving;
        },
        get controls(): ControlGroup {
            const available = !saving && !pending().length && selected.size > 0;
            return {
                id: "Queue selection",
                error,
                controls: [
                    action(
                        "mode",
                        selecting ? "Done" : "Multiselect",
                        () => {
                            selecting = !selecting;
                            ids = [];
                            error = "";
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
                                      ids = [...visible];
                                  },
                                  !saving && visible.size > 0,
                              ),
                              action(
                                  "clear",
                                  "Clear selection",
                                  () => {
                                      ids = [];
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
                              ).map(({ state, label }) =>
                                  action(
                                      state,
                                      label,
                                      () => apply(state),
                                      available,
                                  ),
                              ),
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
