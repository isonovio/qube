import { itemKey } from "../../../../data/models/item.ts";
import type { LibraryItem } from "../../../../data/models/library.ts";
import type { ItemState } from "../../../../data/models/item.ts";
import type { ItemCardModel } from "../../../contracts/cards.ts";
import { action } from "../../../contracts/controls.ts";
import { formatDateTime } from "../../format/date.ts";

export interface CardContext {
    now(): number;
    followed(id: string): boolean;
    selectFeed(id: string): void;
    update(id: string, state: ItemState): Promise<void>;
    available(id: string): boolean;
    selecting(): boolean;
    selected(id: string): boolean;
    toggle(id: string): void;
    details(id: string): { loading: boolean; error: string } | undefined;
    retry(record: LibraryItem): Promise<void>;
    visible(record: LibraryItem, value: boolean): void;
}

export function itemCard(record: LibraryItem, context: CardContext): ItemCardModel {
    const { metadata: item, identity, status, summary } = record;
    return {
        id: itemKey(identity),
        title: item.title,
        url: item.url,
        thumbnailUrl: item.thumbnailUrl,
        date: summary.sortTime === null ? "Publication date unknown" : summary.timeLabel + formatDateTime(summary.sortTime),
        get tint() {
            const age = summary.sortTime === null ? null : context.now() - summary.sortTime;
            return age === null || age < 0 ? "none" : age < 6 * 3600000 ? "recent" : age < 24 * 3600000 ? "today" : age < 7 * 24 * 3600000 ? "week" : "none";
        },
        tone: status.state === "watched" ? "watched" : status.state === "watch_later" ? "later" : status.state === "ignored" ? "ignored" : "normal",
        get feeds() {
            return summary.feeds.map((feed) => ({
                ...feed,
                ...(context.followed(feed.id) ? { select: () => context.selectFeed(feed.id) } : {}),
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
        playback: summary.playback,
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
