import { fetchVideo } from "../apis/video.ts";
import { videoSnapshot } from "./video-snapshot.ts";
import type { VideoSnapshot } from "../models/video-refresh.ts";

export async function fetchVideoSnapshot(bvid: string): Promise<VideoSnapshot> {
    const fetchedAt = Date.now();
    return videoSnapshot(await fetchVideo(bvid), fetchedAt);
}
