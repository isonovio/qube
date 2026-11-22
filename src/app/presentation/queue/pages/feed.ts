import type { QueuePage } from "#src/app/contracts/queue-page.ts";
import { byFeedFilter } from "#src/app/services/library/filters/feed.ts";
import { feedByKey } from "#src/data/library/queries/feeds.ts";
import type { FeedKey } from "#src/data/models/feed.ts";

import { allPage } from "./all.ts";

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
                      filter: byFeedFilter(feeds, key),
                      sections: [{ kind: "feed", feed }],
                  }
                : null;
        },
    };
}
