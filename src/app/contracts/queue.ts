import type { ItemView } from "./library.ts";
import type { ControlGroup } from "./controls.ts";
import type { CategoryViewModel } from "./categories.ts";
import type { ItemCardViewModel } from "./cards.ts";

export type QueueSection = { kind: "controls"; group: ControlGroup } | { kind: "categories"; id: string; model: CategoryViewModel };
export interface QueueViewModel {
    title: string;
    url?: string;
    thumbnailUrl: string | null;
    titleControls: ControlGroup | null;
    sections: readonly QueueSection[];
    search: ControlGroup;
    statuses: ControlGroup;
    selection: ControlGroup;
    readonly records: readonly ItemView[];
    key: string;
    error: string;
    emptyText: string;
    recordKey(record: ItemView): string;
    card(record: ItemView): ItemCardViewModel;
}
