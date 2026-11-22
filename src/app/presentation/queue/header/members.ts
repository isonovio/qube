import { feedKey } from "#src/data/models/feed.ts";
import type { FeedView } from "#src/app/contracts/library.ts";
import type { QueuePage } from "#src/app/contracts/queue-page.ts";
import { action, type ControlGroup } from "#src/app/contracts/controls.ts";
import { feedPage } from "#src/app/presentation/queue/pages/feed.ts";

export function membersGroup(feeds: readonly FeedView[], select: (page: QueuePage) => void): ControlGroup {
    return {
        id: "category-members",
        title: `Feeds (${feeds.length})`,
        controls: [
            ...feeds.map((feed) => action(feedKey(feed.identity), feed.metadata.name, () => select(feedPage(feedKey(feed.identity))))),
            ...(!feeds.length ? [{ kind: "text" as const, id: "empty", text: "No followed feeds in this category." }] : []),
        ],
    };
}
