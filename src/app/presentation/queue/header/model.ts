import type { ControlGroup } from "#src/app/contracts/controls.ts";
import type { IntegrationRuntime } from "#src/app/contracts/integration.ts";
import type { CategoryControl } from "#src/app/controls/categories/control.svelte.ts";
import type { FeedPreferences } from "#src/app/controls/feeds/preferences.svelte.ts";
import { categoryAction, categoryEditorGroups } from "#src/app/presentation/categories/controls.ts";
import type { QueueState } from "#src/app/presentation/queue/state.svelte.ts";
import type { LibraryView } from "#src/app/services/library/state.svelte.ts";
import { isRunning } from "#src/app/services/operations/operation.svelte.ts";
import { feedKey } from "#src/data/models/feed.ts";

import { membersGroup } from "./members.ts";
import { priorityGroup } from "./priority.ts";
import { searchGroup } from "./search.ts";
import { statusGroup } from "./status.ts";

export type QueueHeaderSection = { kind: "title"; id: string; title: string; url?: string; thumbnailUrl: string | null } | { kind: "controls"; id: string; group: ControlGroup };
export interface QueueHeaderViewModel {
    readonly sections: readonly QueueHeaderSection[];
}

export function createQueueHeaderViewModel(
    library: Pick<LibraryView, "categories" | "status">,
    feeds: FeedPreferences,
    categories: CategoryControl,
    integrations: readonly Pick<IntegrationRuntime, "feedControls">[],
    queue: QueueState,
): QueueHeaderViewModel {
    function assignCategory(id: string | null): void {
        const feed = queue.activeFeed;
        if (feed) void feeds.assignCategory(feedKey(feed.identity), id);
    }
    return {
        get sections() {
            const page = queue.resolved;
            const sections: QueueHeaderSection[] = [
                { kind: "title", id: "title", title: page?.title ?? "All followed feeds", url: page?.url, thumbnailUrl: page?.thumbnailUrl ?? null },
            ];
            function append(group: ControlGroup, id: string = group.id): void {
                sections.push({ kind: "controls", id, group });
            }
            const feed = queue.activeFeed;
            if (feed) append(priorityGroup(feed, feeds));
            for (const section of page?.sections ?? []) {
                if (section.kind === "members") append(membersGroup(section.feeds, queue.select));
                else {
                    const [create, ...editing] = categoryEditorGroups(categories, isRunning(feeds.category));
                    append({
                        ...create,
                        id: "feed-categories",
                        controls: [
                            ...library.categories.map((category) =>
                                categoryAction(category, section.feed.status.categoryId, assignCategory, categories, isRunning(feeds.category)),
                            ),
                            categoryAction(null, section.feed.status.categoryId, assignCategory, categories, isRunning(feeds.category)),
                            ...create.controls,
                        ],
                    });
                    for (const group of editing) append(group);
                    for (const integration of integrations) for (const group of integration.feedControls(section.feed.identity)) append(group);
                }
            }
            append(searchGroup(queue.search, queue.searchFor));
            append(statusGroup(queue.status, queue.counts, library.status.phase === "loading", queue.selectStatus));
            append(queue.selection.controls);
            return sections;
        },
    };
}
