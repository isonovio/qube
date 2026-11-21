import { feedKey } from "../../../../data/models/feed.ts";
import type { FeedView } from "../../../contracts/library.ts";
import type { QueuePage } from "../../../contracts/queue-page.ts";
import { action, type ControlGroup } from "../../../contracts/controls.ts";
import { feedPage } from "../pages/feed.ts";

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
