import { feedKey } from "../../../../data/models/feed.ts";
import type { QueueFilter } from "../../../contracts/filters.ts";
import { fromFeedIds } from "../../../services/library/filters.ts";
import { allFilter } from "./all.ts";

export function feedFilter(id: string): QueueFilter {
    return {
        id: `feed:${id}`,
        fallback: allFilter,
        resolve({ feeds }) {
            const feed = feeds.find((feed) => feedKey(feed.identity) === id && feed.status.followed);
            return feed
                ? {
                      title: feed.metadata.name,
                      url: feed.metadata.url,
                      thumbnailUrl: feed.metadata.thumbnailUrl,
                      scope: fromFeedIds(new Set([id])),
                      sections: [{ kind: "feed", feed }],
                  }
                : null;
        },
    };
}
