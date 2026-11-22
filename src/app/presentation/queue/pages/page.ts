import type { FeedKey } from "#src/data/models/feed.ts";

// What the queue is showing. A page is plain data; `resolvePage` turns it into a title, a filter and header sections.
export type QueuePage =
    | { readonly kind: "all" }
    | { readonly kind: "priority"; readonly priority: number | null }
    | { readonly kind: "category"; readonly id: string | null }
    | { readonly kind: "feed"; readonly key: FeedKey };

export function allPage(): QueuePage {
    return { kind: "all" };
}

export function priorityPage(priority: number | null): QueuePage {
    return { kind: "priority", priority };
}

export function categoryPage(id: string | null): QueuePage {
    return { kind: "category", id };
}

export function feedPage(key: FeedKey): QueuePage {
    return { kind: "feed", key };
}

export function samePage(first: QueuePage, second: QueuePage): boolean {
    switch (first.kind) {
        case "all":
            return second.kind === "all";
        case "priority":
            return second.kind === "priority" && second.priority === first.priority;
        case "category":
            return second.kind === "category" && second.id === first.id;
        case "feed":
            return second.kind === "feed" && second.key === first.key;
    }
}

// A text form that differs for every page. It labels rendered entries; pages are compared with `samePage`.
export function pageId(page: QueuePage): string {
    switch (page.kind) {
        case "all":
            return "all";
        case "priority":
            return `priority:${page.priority}`;
        case "category":
            return `category:${page.id}`;
        case "feed":
            return `feed:${page.key}`;
    }
}

// Where the queue goes when a page stops resolving: a removed category leads to Unassigned, an unfollowed feed to All.
export function fallbackPage(page: QueuePage): QueuePage {
    return page.kind === "category" ? categoryPage(null) : allPage();
}
