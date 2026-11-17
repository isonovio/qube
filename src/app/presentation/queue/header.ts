import { feedKey } from "../../../data/models/feed.ts";
import type { LibraryView, FeedView } from "../../contracts/library.ts";
import type { FeedPreferences } from "../../contracts/feed-preferences.ts";
import type { IntegrationRuntime } from "../../contracts/integration.ts";
import type { QueueViewModel, QueueSection } from "../../contracts/queue.ts";
import type { QueuePage, ResolvedPage } from "../../contracts/queue-page.ts";
import { action } from "../../contracts/controls.ts";
import { priorities, type StatusChoice } from "../filters/choices.ts";
import { feedPage } from "./pages/feed.ts";
import { createCategoryViewModel } from "../categories/model.svelte.ts";

interface HeaderContext {
    readonly resolved: ResolvedPage | null;
    readonly activeFeed: FeedView | null;
    readonly search: string;
    readonly status: StatusChoice;
    readonly counts: Record<StatusChoice, number>;
    select(filter: QueuePage): void;
    searchFor(value: string): void;
    selectStatus(status: StatusChoice): void;
}

export type QueueHeaderViewModel = Pick<QueueViewModel, "title" | "url" | "thumbnailUrl" | "titleControls" | "sections" | "search" | "statuses">;

export function createQueueHeaderViewModel(
    library: Pick<LibraryView, "categories" | "loading">,
    feeds: FeedPreferences,
    integrations: readonly Pick<IntegrationRuntime, "feedControls">[],
    context: HeaderContext,
): QueueHeaderViewModel {
    const categories = createCategoryViewModel(
        () => library.categories,
        () => context.activeFeed?.status.categoryId,
        (id) => {
            if (context.activeFeed) void feeds.assignCategory(feedKey(context.activeFeed.identity), id);
        },
        () => feeds.savingCategory,
    );
    return {
        get title() {
            return context.resolved?.title ?? "All followed feeds";
        },
        get url() {
            return context.resolved?.url;
        },
        get thumbnailUrl() {
            return context.resolved?.thumbnailUrl ?? null;
        },
        get titleControls(): QueueViewModel["titleControls"] {
            const feed = context.activeFeed;
            return feed
                ? {
                      id: "Assign feed priority",
                      controls: [
                          { kind: "text", id: "label", text: "Priority" },
                          ...priorities.map((priority) => ({
                              ...action(
                                  String(priority),
                                  String(priority ?? "None"),
                                  () => feeds.assignPriority(feedKey(feed.identity), priority),
                                  !feeds.savingPriority,
                                  feed.status.priority === priority,
                              ),
                              title: priority === null ? "Clear priority" : `Assign priority ${priority}`,
                          })),
                      ],
                  }
                : null;
        },
        get sections() {
            const sections: QueueSection[] = [];
            for (const section of context.resolved?.sections ?? []) {
                if (section.kind === "feed") {
                    sections.push({
                        kind: "categories",
                        id: "feed-categories",
                        model: categories,
                    });
                    for (const integration of integrations) for (const group of integration.feedControls(section.feed)) sections.push({ kind: "controls", group });
                } else
                    sections.push({
                        kind: "controls",
                        group: {
                            id: "Feeds in this category",
                            title: `Feeds (${section.feeds.length})`,
                            controls: [
                                ...section.feeds.map((feed) => action(feedKey(feed.identity), feed.metadata.name, () => context.select(feedPage(feedKey(feed.identity))))),
                                ...(!section.feeds.length
                                    ? [
                                          {
                                              kind: "text" as const,
                                              id: "empty",
                                              text: "No followed feeds in this category.",
                                          },
                                      ]
                                    : []),
                            ],
                        },
                    });
            }
            return sections;
        },
        get search(): QueueViewModel["search"] {
            return {
                id: "Queue search",
                controls: [
                    { kind: "text", id: "label", text: "Search" },
                    {
                        kind: "input",
                        id: "search",
                        label: "Search video titles",
                        inputType: "search",
                        description: "Case-sensitive literal substring match",
                        placeholder: "Exact substring in title",
                        value: context.search,
                        available: true,
                        change: context.searchFor,
                    },
                    ...(context.search ? [action("clear", "Clear", () => context.searchFor(""))] : []),
                ],
            };
        },
        get statuses() {
            return {
                id: "Watch status",
                controls: [
                    ...(["all", "unwatched", "watch_later", "watched", "ignored"] as const).map((choice) =>
                        action(
                            choice,
                            `${{ all: "All", unwatched: "Unwatched", watch_later: "Watch Later", watched: "Watched", ignored: "Ignored" }[choice]} (${context.counts[choice]})`,
                            () => {
                                context.selectStatus(choice);
                            },
                            true,
                            choice === context.status,
                        ),
                    ),
                    ...(library.loading
                        ? [
                              {
                                  kind: "text" as const,
                                  id: "loading",
                                  text: "Loading…",
                              },
                          ]
                        : []),
                ],
            };
        },
    };
}
