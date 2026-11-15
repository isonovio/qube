import { untrack } from "svelte";
import type { createLibraryControl } from "../../controls/library/control.svelte.ts";
import type {
    IntegrationDefinition,
    IntegrationRuntime,
} from "../../contracts/integration.ts";
import type { QueueModel, QueueSection } from "../../contracts/queue.ts";
import type { QueueFilter } from "../../contracts/filters.ts";
import { action } from "../../contracts/controls.ts";
import { queryItems } from "../../../data/queries/filters.ts";
import {
    countStatuses,
    priorities,
    type StatusFilter,
} from "../../../data/queries/queue.ts";
import { allFilter } from "./filters/all.ts";
import { feedFilter } from "./filters/feed.ts";
import { createCategoryModel } from "../categories/model.svelte.ts";
import { createSelection } from "./selection.svelte.ts";
import { createVisibleMetadata } from "../../services/metadata/visible.svelte.ts";
import { itemCard } from "./items/card.ts";

export function createQueueModel(
    library: ReturnType<typeof createLibraryControl>,
    integrations: readonly {
        definition: IntegrationDefinition;
        runtime: IntegrationRuntime;
    }[],
) {
    let selected = $state.raw<QueueFilter>(allFilter());
    let status = $state<StatusFilter>("unwatched");
    let search = $state("");
    let now = $state(Date.now());
    let timer: ReturnType<typeof setInterval> | undefined;
    const resolved = $derived(selected.resolve(library));
    const activeFeed = $derived(
        resolved?.sections.find((section) => section.kind === "feed")?.feed ??
            null,
    );
    const scoped = $derived(
        resolved ? queryItems(library.items, resolved.scope) : [],
    );
    const matches = $derived(
        search === ""
            ? scoped
            : scoped.filter((record) =>
                  record.item.metadata.title.includes(search),
              ),
    );
    const counts = $derived(countStatuses(matches));
    const visible = $derived(
        status === "all"
            ? matches
            : matches.filter((record) => record.status.state === status),
    );
    const followed = $derived(
        new Set(
            library.feeds
                .filter((feed) => feed.preferences.followed)
                .map((feed) => feed.feed.id),
        ),
    );
    const selection = createSelection(
        () => visible,
        () => library.pending,
        library.updateMany,
    );
    const metadata = createVisibleMetadata(
        () => library.items,
        library.ensureMetadata,
    );
    const categories = createCategoryModel(
        () => library.categories,
        () => activeFeed?.preferences.categoryId,
        (id) => {
            if (activeFeed) void library.assignCategory(activeFeed.feed.id, id);
        },
        () => library.savingCategory,
    );
    function select(filter: QueueFilter): void {
        selected = filter;
        selection.reset();
    }
    function searchFor(value: string): void {
        search = value;
        selection.reset();
    }
    const cleanup = $effect.root(() => {
        $effect(() => {
            if (!library.loading && !resolved) select(selected.fallback());
        });
        $effect(() => {
            const feed = activeFeed;
            untrack(() => {
                for (const integration of integrations)
                    integration.runtime.openFeed(
                        feed &&
                            integration.definition.data.acceptsFeed({
                                id: feed.feed.id,
                                data: feed.feed,
                                fetchedAt: 0,
                            })
                            ? feed
                            : null,
                    );
            });
        });
    });
    const model: QueueModel = {
        get title() {
            return resolved?.title ?? "All followed feeds";
        },
        get url() {
            return resolved?.url;
        },
        get titleControls(): QueueModel["titleControls"] {
            const feed = activeFeed;
            return feed
                ? {
                      id: "Assign feed priority",
                      controls: [
                          { kind: "text", id: "label", text: "Priority" },
                          ...priorities.map((priority) => ({
                              ...action(
                                  String(priority),
                                  String(priority ?? "None"),
                                  () =>
                                      library.assignPriority(
                                          feed.feed.id,
                                          priority,
                                      ),
                                  !library.savingPriority,
                                  feed.preferences.priority === priority,
                              ),
                              title:
                                  priority === null
                                      ? "Clear priority"
                                      : `Assign priority ${priority}`,
                          })),
                      ],
                  }
                : null;
        },
        get sections() {
            const sections: QueueSection[] = [];
            for (const section of resolved?.sections ?? []) {
                if (section.kind === "feed") {
                    sections.push({
                        kind: "categories",
                        id: "feed-categories",
                        model: categories,
                    });
                    for (const integration of integrations)
                        for (const group of integration.runtime.feedControls(
                            section.feed,
                        ))
                            sections.push({ kind: "controls", group });
                } else
                    sections.push({
                        kind: "controls",
                        group: {
                            id: "Feeds in this category",
                            title: `Feeds (${section.feeds.length})`,
                            controls: [
                                ...section.feeds.map(({ feed }) =>
                                    action(feed.id, feed.metadata.name, () =>
                                        select(feedFilter(feed.id)),
                                    ),
                                ),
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
        get search(): QueueModel["search"] {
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
                        value: search,
                        available: true,
                        change: searchFor,
                    },
                    ...(search
                        ? [action("clear", "Clear", () => searchFor(""))]
                        : []),
                ],
            };
        },
        get statuses() {
            return {
                id: "Watch status",
                controls: [
                    ...(
                        [
                            "all",
                            "unwatched",
                            "watch_later",
                            "watched",
                            "ignored",
                        ] as const
                    ).map((choice) =>
                        action(
                            choice,
                            `${{ all: "All", unwatched: "Unwatched", watch_later: "Watch Later", watched: "Watched", ignored: "Ignored" }[choice]} (${counts[choice]})`,
                            () => {
                                status = choice;
                                selection.reset();
                            },
                            true,
                            choice === status,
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
        get selection() {
            return selection.controls;
        },
        get records() {
            return visible;
        },
        get key() {
            return JSON.stringify([selected.id, status, search]);
        },
        get error() {
            return library.error;
        },
        get emptyText() {
            return library.loading || library.error || visible.length
                ? ""
                : followed.size
                  ? "No saved videos match the selected filters and search."
                  : "No followed feeds loaded. Load followed feeds to get started.";
        },
        card: (record) =>
            itemCard(record, {
                now: () => now,
                followed: (id) => followed.has(id),
                selectFeed: (id) => select(feedFilter(id)),
                update: library.update,
                available: (id) =>
                    !selection.saving && !library.pending.includes(id),
                selecting: () => selection.selecting,
                selected: (id) => selection.selected.has(id),
                toggle: selection.toggle,
                details: (id) => metadata.states[id],
                retry: (record) => metadata.refresh(record, true),
                visible: metadata.visible,
            }),
    };
    return {
        model,
        select,
        get selected() {
            return selected;
        },
        start(): void {
            metadata.start();
            timer = setInterval(() => {
                now = Date.now();
            }, 60000);
        },
        dispose(): void {
            cleanup();
            metadata.dispose();
            if (timer) clearInterval(timer);
        },
    };
}
