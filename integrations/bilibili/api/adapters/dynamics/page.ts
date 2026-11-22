import { feedKey } from "#src/data/models/feed.ts";
import { type DynamicsPage, fetchDynamics } from "#integrations/bilibili/api/endpoints/dynamics.ts";
import { bilibiliUp } from "#integrations/bilibili/data/models/feed.ts";
import { videoUrl } from "#integrations/bilibili/data/models/video.ts";
import type { VideoSnapshot } from "#integrations/bilibili/data/models/video-snapshot.ts";

export function dynamicsVideos(page: DynamicsPage, fetchedAt: number): VideoSnapshot[] {
    const videos = new Map<string, VideoSnapshot>();
    for (const upload of page.videos) {
        const id = upload.bvid;
        const creators = new Map((videos.get(id)?.creators ?? []).map((creator) => [feedKey(creator.identity), creator]));
        const creator = bilibiliUp(upload.creator.mid, upload.creator.name, upload.creator.thumbnailUrl);
        creators.set(feedKey(creator.identity), creator);
        const activityAt = Math.max(upload.activityAt ?? 0, videos.get(id)?.activityAt ?? 0);
        videos.set(id, {
            bvid: upload.bvid,
            fetchedAt,
            ...(activityAt > 0 ? { activityAt } : {}),
            metadata: {
                url: videoUrl(upload.bvid),
                title: upload.title,
                thumbnailUrl: upload.thumbnailUrl,
                publishedAt: null,
            },
            creators: [...creators.values()],
            creatorsComplete: false,
            parts: [],
            partsComplete: false,
        });
    }
    return [...videos.values()];
}

export async function fetchDynamicsPage(offset: string | null): Promise<Omit<DynamicsPage, "videos"> & { videos: VideoSnapshot[] }> {
    const fetchedAt = Date.now();
    const page = await fetchDynamics(offset);
    return { ...page, videos: dynamicsVideos(page, fetchedAt) };
}
