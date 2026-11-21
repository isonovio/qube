import { feedKey } from "../../../../src/data/models/feed.ts";
import type { ItemView } from "../../../../src/app/contracts/library.ts";
import type { BilibiliVideoRecord } from "../../data/models/video-record.ts";
import { videoProgress } from "./playback.ts";

export function itemView(record: BilibiliVideoRecord): ItemView {
    const { identity, metadata, status } = record;
    const progress = videoProgress(metadata, status);
    const active = metadata.parts.entries.filter((part) => part.observation.active).toSorted((a, b) => a.position - b.position);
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
            parts: () => progress.segments.map((segment, index) => ({ duration: segment.total, position: active[index]?.position ?? index + 1 })),
        },
        status: { state: status.state, parts: () => progress.segments.map((segment) => ({ position: segment.watched })) },
        feeds: metadata.creators.map((creator) => ({ id: feedKey(creator.identity), name: creator.metadata.name })),
        sortTime: times.length ? Math.max(...times) : null,
        duration: () => (progress.completeInventory ? progress.total : null),
    };
}
