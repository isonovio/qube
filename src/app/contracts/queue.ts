import type { LibraryItem } from "../../data/models/library.ts";
import type { ControlGroup } from "./controls.ts";
import type { CategoryModel } from "./categories.ts";
import type { ItemCardModel } from "./cards.ts";

export type QueueSection = { kind: "controls"; group: ControlGroup } | { kind: "categories"; id: string; model: CategoryModel };
export interface QueueModel {
    title: string;
    url?: string;
    thumbnailUrl: string | null;
    titleControls: ControlGroup | null;
    sections: readonly QueueSection[];
    search: ControlGroup;
    statuses: ControlGroup;
    selection: ControlGroup;
    records: LibraryItem[];
    key: string;
    error: string;
    emptyText: string;
    recordKey(record: LibraryItem): string;
    card(record: LibraryItem): ItemCardModel;
}
