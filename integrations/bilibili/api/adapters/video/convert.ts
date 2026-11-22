import { imageUrl } from "#integrations/bilibili/api/schemas/fields.ts";
import type { VideoDetails } from "#integrations/bilibili/api/schemas/video.ts";
import { bilibiliUp } from "#integrations/bilibili/data/models/feed.ts";
import { videoUrl } from "#integrations/bilibili/data/models/video.ts";
import type { VideoSnapshot } from "#integrations/bilibili/data/models/video-snapshot.ts";

export function videoSnapshot(details: VideoDetails, fetchedAt: number): VideoSnapshot {
    const creators = new Map([details.owner, ...(details.staff ?? [])].map((creator) => [creator.mid, bilibiliUp(String(creator.mid), creator.name, imageUrl(creator.face))]));
    return {
        bvid: details.bvid,
        metadata: {
            url: videoUrl(details.bvid),
            title: details.title,
            thumbnailUrl: imageUrl(details.pic),
            publishedAt: details.pubdate === null ? null : details.pubdate * 1000,
        },
        fetchedAt,
        creators: [...creators.values()],
        creatorsComplete: true,
        parts: details.pages
            .toSorted((a, b) => a.page - b.page)
            .map((part) => ({
                cid: String(part.cid),
                title: part.part,
                position: part.page,
                durationSeconds: part.duration,
            })),
        partsComplete: true,
    };
}
