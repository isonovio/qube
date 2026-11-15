import { fetchDynamics, type DynamicsPage } from "../apis/dynamics.ts";
import { bilibiliUp } from "../models/feed.ts";
import { videoId } from "../models/video.ts";
import type { VideoSnapshot } from "../models/video-refresh.ts";

export function dynamicsVideos(
    page: DynamicsPage,
    fetchedAt: number,
): VideoSnapshot[] {
    const videos = new Map<string, VideoSnapshot>();
    for (const upload of page.videos) {
        const id = videoId(upload.bvid);
        const creators = new Map(
            (videos.get(id)?.creators ?? []).map((creator) => [
                creator.id,
                creator,
            ]),
        );
        const creator = bilibiliUp(
            upload.creator.mid,
            upload.creator.name,
            upload.creator.thumbnailUrl,
        );
        creators.set(creator.id, creator);
        const activityAt = Math.max(
            upload.activityAt ?? 0,
            videos.get(id)?.activityAt ?? 0,
        );
        videos.set(id, {
            id,
            type: "bilibili_video",
            bvid: upload.bvid,
            fetchedAt,
            ...(activityAt > 0 ? { activityAt } : {}),
            metadata: {
                url: `https://www.bilibili.com/video/${upload.bvid}/`,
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

export async function fetchDynamicsPage(
    offset: string | null,
): Promise<Omit<DynamicsPage, "videos"> & { videos: VideoSnapshot[] }> {
    const fetchedAt = Date.now();
    const page = await fetchDynamics(offset);
    return { ...page, videos: dynamicsVideos(page, fetchedAt) };
}
