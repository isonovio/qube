import { feedKey } from "../../../../src/data/models/feed.ts";
import type { ItemView } from "../../../../src/app/contracts/library.ts";
import type { BilibiliVideoRecord } from "../../data/models/video-record.ts";
import { videoProgress } from "./playback.ts";

export function itemView(record: BilibiliVideoRecord): ItemView {
    const { identity, metadata, status } = record;
    const times = [metadata.publishedAt ?? metadata.activityAt ?? null, ...metadata.parts.entries.map((part) => part.observation.contentChangedAt)].filter(
        (time): time is number => time !== null,
    );
    return {
        identity,
        metadata: {
            title: metadata.title,
            url: metadata.url,
            thumbnailUrl: metadata.thumbnailUrl,
            publishedAt: metadata.publishedAt,
        },
        status: { state: status.state },
        feeds: metadata.creators.map((creator) => ({ id: feedKey(creator.identity), name: creator.metadata.name })),
        sortTime: times.length ? Math.max(...times) : null,
        playback: videoProgress(metadata, status),
    };
}
