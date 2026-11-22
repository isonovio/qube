import { action, type ActionControl } from "#src/app/contracts/controls.ts";
import type { ItemView } from "#src/app/contracts/library.ts";
import type { ItemActions } from "#src/app/controls/items/state.svelte.ts";
import { formatDateTime } from "#src/app/presentation/format/date.ts";
import type { SelectionController } from "#src/app/presentation/queue/selection.svelte.ts";
import type { VisibleMetadata } from "#src/app/services/metadata/visible.svelte.ts";
import { isRunning } from "#src/app/services/operations/operation.svelte.ts";
import { day, hour } from "#src/data/duration.ts";
import type { FeedKey } from "#src/data/models/feed.ts";
import { itemKey } from "#src/data/models/item.ts";

import { createPlaybackViewModel, type PlaybackViewModel } from "./playback-model.ts";
import { type ItemTone, stateWording } from "./states.ts";

export interface ItemCardViewModel {
    id: string;
    title: string;
    url: string;
    thumbnailUrl: string | null;
    date: string;
    tint: "none" | "recent" | "today" | "week";
    tone: ItemTone;
    feeds: readonly { id: string; name: string; select?: () => void }[];
    actions: readonly ActionControl[];
    playback: PlaybackViewModel | null;
    selecting: boolean;
    selected: boolean;
    available: boolean;
    toggleSelection(): void;
    loadingDetails: boolean;
    detailError: string;
    retry: ActionControl;
    visible(value: boolean): void;
}

const toggleStates = ["watched", "watch_later", "ignored"] as const;

// What the queue itself supplies to every card.
export interface CardScope {
    readonly now: number;
    readonly followed: ReadonlySet<FeedKey>;
    openFeed(key: FeedKey): void;
}

export function createItemCardViewModel(
    record: ItemView,
    queue: CardScope,
    items: Pick<ItemActions, "pending" | "updateState">,
    selection: Pick<SelectionController, "selecting" | "selected" | "state" | "toggle">,
    metadata: Pick<VisibleMetadata, "states" | "refresh" | "visible">,
): ItemCardViewModel {
    const { metadata: item, identity, status, sortTime, feeds } = record;
    const key = itemKey(identity);
    function available(): boolean {
        return !isRunning(selection.state) && !items.pending.includes(key);
    }
    return {
        id: key,
        title: item.title,
        url: item.url,
        thumbnailUrl: item.thumbnailUrl,
        date: sortTime === null ? "Publication date unknown" : (item.publishedAt === null ? "Updated " : "") + formatDateTime(sortTime),
        get tint() {
            const age = sortTime === null ? null : queue.now - sortTime;
            return age === null || age < 0 ? "none" : age < 6 * hour ? "recent" : age < day ? "today" : age < 7 * day ? "week" : "none";
        },
        tone: stateWording[status.state].tone,
        get feeds() {
            return feeds.map((feed) => ({
                id: feed.key,
                name: feed.name,
                ...(queue.followed.has(feed.key) ? { select: () => queue.openFeed(feed.key) } : {}),
            }));
        },
        get actions() {
            return toggleStates.map((state) => {
                const { label, icon } = stateWording[state].toggle!;
                const active = status.state === state;
                return {
                    ...action(state, label, () => items.updateState(key, active ? "unwatched" : state), available(), active),
                    icon,
                    title: active ? `${label} — click to mark unwatched` : label,
                };
            });
        },
        playback: createPlaybackViewModel(record.playback),
        get selecting() {
            return selection.selecting;
        },
        get selected() {
            return selection.selected.has(key);
        },
        get available() {
            return available();
        },
        toggleSelection: () => {
            if (available()) selection.toggle(key);
        },
        get loadingDetails() {
            return metadata.states[key]?.loading ?? false;
        },
        get detailError() {
            return metadata.states[key]?.error ?? "";
        },
        get retry() {
            return action("retry", "Retry details", () => metadata.refresh(record, true), !metadata.states[key]?.loading);
        },
        visible: (value) => metadata.visible(record, value),
    };
}
