import { fetchVideo } from "../../apis/video.ts";
import type { VideoSnapshot } from "../../models/video-snapshot.ts";
import { videoSnapshot } from "./convert.ts";

export async function fetchVideoSnapshot(bvid: string): Promise<VideoSnapshot> {
    const fetchedAt = Date.now();
    return videoSnapshot(await fetchVideo(bvid), fetchedAt);
}
