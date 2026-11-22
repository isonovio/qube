import { followedFeedsFilter } from "#src/app/queries/items.ts";
import { feedByKey } from "#src/data/library/queries/feeds.ts";
import { type FeedKey, feedKey } from "#src/data/models/feed.ts";

import { allPage } from "./all.ts";
import type { QueuePage } from "./page.ts";

export function feedPage(key: FeedKey): QueuePage {
    return {
        id: `feed:${key}`,
        fallback: allPage,
        resolve({ feeds }) {
            const feed = feedByKey({ feeds }, key);
            return feed?.status.followed
                ? {
                      title: feed.metadata.name,
                      url: feed.metadata.url,
                      thumbnailUrl: feed.metadata.thumbnailUrl,
                      filter: followedFeedsFilter(feeds, (candidate) => feedKey(candidate.identity) === key),
                      sections: [{ kind: "feed", feed }],
                  }
                : null;
        },
    };
}
