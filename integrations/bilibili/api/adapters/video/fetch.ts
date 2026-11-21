import { fetchVideo } from "../../endpoints/video.ts";
import type { VideoSnapshot } from "../../../data/models/video-snapshot.ts";
import { videoSnapshot } from "./convert.ts";

export async function fetchVideoSnapshot(bvid: string): Promise<VideoSnapshot> {
    const fetchedAt = Date.now();
    return videoSnapshot(await fetchVideo(bvid), fetchedAt);
}
