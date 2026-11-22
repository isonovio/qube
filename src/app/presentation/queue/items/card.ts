import { action, type ActionControl } from "#src/app/contracts/controls.ts";
import type { ItemView } from "#src/app/contracts/library.ts";
import { formatDateTime } from "#src/app/presentation/format/date.ts";
import type { FeedKey } from "#src/data/models/feed.ts";
import type { ItemKey, ItemState } from "#src/data/models/item.ts";
import { itemKey } from "#src/data/models/item.ts";

import { createPlaybackViewModel, type PlaybackViewModel } from "./playback-model.ts";

export interface ItemCardViewModel {
    id: string;
    title: string;
    url: string;
    thumbnailUrl: string | null;
    date: string;
    tint: "none" | "recent" | "today" | "week";
    tone: "normal" | "watched" | "later" | "ignored";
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

export interface CardContext {
    now(): number;
    followed(key: FeedKey): boolean;
    selectFeed(key: FeedKey): void;
    update(key: ItemKey, state: ItemState): Promise<void>;
    available(key: ItemKey): boolean;
    selecting(): boolean;
    selected(key: ItemKey): boolean;
    toggle(key: ItemKey): void;
    details(key: ItemKey): { loading: boolean; error: string } | undefined;
    retry(record: ItemView): Promise<void>;
    visible(record: ItemView, value: boolean): void;
}

export function createItemCardViewModel(record: ItemView, context: CardContext): ItemCardViewModel {
    const { metadata: item, identity, status, sortTime, feeds } = record;
    return {
        id: itemKey(identity),
        title: item.title,
        url: item.url,
        thumbnailUrl: item.thumbnailUrl,
        date: sortTime === null ? "Publication date unknown" : (item.publishedAt === null ? "Updated " : "") + formatDateTime(sortTime),
        get tint() {
            const age = sortTime === null ? null : context.now() - sortTime;
            return age === null || age < 0 ? "none" : age < 6 * 3600000 ? "recent" : age < 24 * 3600000 ? "today" : age < 7 * 24 * 3600000 ? "week" : "none";
        },
        tone: status.state === "watched" ? "watched" : status.state === "watch_later" ? "later" : status.state === "ignored" ? "ignored" : "normal",
        get feeds() {
            return feeds.map((feed) => ({
                id: feed.key,
                name: feed.name,
                ...(context.followed(feed.key) ? { select: () => context.selectFeed(feed.key) } : {}),
            }));
        },
        get actions() {
            return (
                [
                    { state: "watched", label: "Mark Watched", icon: "check" },
                    {
                        state: "watch_later",
                        label: "Watch Later",
                        icon: "clock",
                    },
                    { state: "ignored", label: "Ignored", icon: "ignore" },
                ] as const
            ).map(({ state, label, icon }) => ({
                ...action(
                    state,
                    label,
                    () => context.update(itemKey(identity), status.state === state ? "unwatched" : state),
                    context.available(itemKey(identity)),
                    status.state === state,
                ),
                icon,
                title: status.state === state ? `${label} — click to mark unwatched` : label,
            }));
        },
        playback: createPlaybackViewModel(record.playback),
        get selecting() {
            return context.selecting();
        },
        get selected() {
            return context.selected(itemKey(identity));
        },
        get available() {
            return context.available(itemKey(identity));
        },
        toggleSelection: () => {
            if (context.available(itemKey(identity))) context.toggle(itemKey(identity));
        },
        get loadingDetails() {
            return context.details(itemKey(identity))?.loading ?? false;
        },
        get detailError() {
            return context.details(itemKey(identity))?.error ?? "";
        },
        get retry() {
            return action("retry", "Retry details", () => context.retry(record), !context.details(itemKey(identity))?.loading);
        },
        visible: (value) => context.visible(record, value),
    };
}
