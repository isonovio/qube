import type { VideoSnapshot } from "./video-snapshot.ts";
import type { BilibiliVideoStatus } from "./video.ts";

export interface HistoryVideoUpdate {
    snapshot: VideoSnapshot;
    status: BilibiliVideoStatus;
}
