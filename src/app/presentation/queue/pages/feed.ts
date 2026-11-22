import type { QueuePage } from "#src/app/contracts/queue-page.ts";
import { byFeedFilter } from "#src/app/services/library/filters/feed.ts";
import { feedById } from "#src/data/library/queries/feeds.ts";

import { allPage } from "./all.ts";

export function feedPage(id: string): QueuePage {
    return {
        id: `feed:${id}`,
        fallback: allPage,
        resolve({ feeds }) {
            const feed = feedById({ feeds }, id);
            return feed?.status.followed
                ? {
                      title: feed.metadata.name,
                      url: feed.metadata.url,
                      thumbnailUrl: feed.metadata.thumbnailUrl,
                      filter: byFeedFilter(feeds, id),
                      sections: [{ kind: "feed", feed }],
                  }
                : null;
        },
    };
}
