import type { QueueFilter } from "../../../contracts/filters.ts";
import { fromFeedIds } from "../../../../data/queries/filters.ts";
import { allFilter } from "./all.ts";

export function feedFilter(id: string): QueueFilter {
    return {
        id: `feed:${id}`,
        fallback: allFilter,
        resolve({ feeds }) {
            const feed = feeds.find(
                (feed) => feed.feed.id === id && feed.preferences.followed,
            );
            return feed
                ? {
                      title: feed.feed.metadata.name,
                      url: feed.feed.metadata.url,
                      scope: fromFeedIds(new Set([id])),
                      sections: [{ kind: "feed", feed }],
                  }
                : null;
        },
    };
}
