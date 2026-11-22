import type { ItemCardViewModel } from "./cards.ts";
import type { ControlGroup } from "./controls.ts";
import type { ItemView } from "./library.ts";

export type QueueHeaderSection = { kind: "title"; id: string; title: string; url?: string; thumbnailUrl: string | null } | { kind: "controls"; id: string; group: ControlGroup };

export interface QueueHeaderViewModel {
    readonly sections: readonly QueueHeaderSection[];
}

export interface QueueViewModel {
    readonly header: QueueHeaderViewModel;
    readonly records: readonly ItemView[];
    readonly key: string;
    readonly error: string;
    readonly emptyText: string;
    recordKey(record: ItemView): string;
    card(record: ItemView): ItemCardViewModel;
}
