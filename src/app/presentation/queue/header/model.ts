import type { LibraryWriter } from "../../../../data/library/updates/records.ts";
import { feedKey } from "../../../../data/models/feed.ts";
import type { LibraryView, FeedView } from "../../../contracts/library.ts";
import type { FeedPreferences } from "../../../contracts/feed-preferences.ts";
import type { IntegrationRuntime } from "../../../contracts/integration.ts";
import type { QueueHeaderViewModel, QueueHeaderSection } from "../../../contracts/queue.ts";
import type { QueuePage, ResolvedPage } from "../../../contracts/queue-page.ts";
import type { ControlGroup } from "../../../contracts/controls.ts";
import type { StatusChoice } from "../../filters/choices.ts";
import { createCategoryControl } from "../../../controls/categories/control.svelte.ts";
import { categoryAction, categoryEditorGroups } from "../../categories/controls.ts";
import { searchGroup } from "./search.ts";
import { statusGroup } from "./status.ts";
import { priorityGroup } from "./priority.ts";
import { membersGroup } from "./members.ts";

interface HeaderContext {
    readonly resolved: ResolvedPage | null;
    readonly activeFeed: FeedView | null;
    readonly search: string;
    readonly status: StatusChoice;
    readonly counts: Readonly<Record<StatusChoice, number>>;
    readonly selection: ControlGroup;
    select(page: QueuePage): void;
    searchFor(value: string): void;
    selectStatus(status: StatusChoice): void;
}

export function createQueueHeaderViewModel(
    library: Pick<LibraryView, "categories" | "loading"> & { data: LibraryWriter },
    feeds: FeedPreferences,
    integrations: readonly Pick<IntegrationRuntime, "feedControls">[],
    context: HeaderContext,
): QueueHeaderViewModel {
    const categories = createCategoryControl(
        library.data,
        () => library.categories,
        () => feeds.savingCategory,
    );
    function assignCategory(id: string | null): void {
        const feed = context.activeFeed;
        if (feed) void feeds.assignCategory(feedKey(feed.identity), id);
    }
    return {
        get sections() {
            const page = context.resolved;
            const sections: QueueHeaderSection[] = [
                { kind: "title", id: "title", title: page?.title ?? "All followed feeds", url: page?.url, thumbnailUrl: page?.thumbnailUrl ?? null },
            ];
            function append(group: ControlGroup, id: string = group.id): void {
                sections.push({ kind: "controls", id, group });
            }
            const feed = context.activeFeed;
            if (feed) append(priorityGroup(feed, feeds));
            for (const section of page?.sections ?? []) {
                if (section.kind === "members") append(membersGroup(section.feeds, context.select));
                else {
                    const [create, ...editing] = categoryEditorGroups(categories, feeds.savingCategory);
                    append({
                        ...create,
                        id: "feed-categories",
                        controls: [
                            ...library.categories.map((category) => categoryAction(category, section.feed.status.categoryId, assignCategory, categories, feeds.savingCategory)),
                            categoryAction(null, section.feed.status.categoryId, assignCategory, categories, feeds.savingCategory),
                            ...create.controls,
                        ],
                    });
                    for (const group of editing) append(group);
                    for (const integration of integrations) for (const group of integration.feedControls(section.feed.identity)) append(group);
                }
            }
            append(searchGroup(context.search, context.searchFor));
            append(statusGroup(context.status, context.counts, library.loading, context.selectStatus));
            append(context.selection);
            return sections;
        },
    };
}
