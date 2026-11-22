import type { VideoDetails } from "#integrations/bilibili/api/schemas/video.ts";
import { bilibiliUp } from "#integrations/bilibili/data/models/feed.ts";
import type { VideoSnapshot } from "#integrations/bilibili/data/models/video-snapshot.ts";

function thumbnail(value: string | null): string | null {
    if (!value) return null;
    try {
        const url = new URL(value.startsWith("//") ? `https:${value}` : value);
        return url.protocol === "https:" || url.protocol === "http:" ? url.href : null;
    } catch {
        return null;
    }
}

export function videoSnapshot(details: VideoDetails, fetchedAt: number): VideoSnapshot {
    const creators = new Map([details.owner, ...(details.staff ?? [])].map((creator) => [creator.mid, bilibiliUp(String(creator.mid), creator.name, thumbnail(creator.face))]));
    return {
        bvid: details.bvid,
        metadata: {
            url: `https://www.bilibili.com/video/${encodeURIComponent(details.bvid)}/`,
            title: details.title,
            thumbnailUrl: thumbnail(details.pic),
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
