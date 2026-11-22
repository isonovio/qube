import type { VideoSnapshot } from "./video-snapshot.ts";
import type { PlaybackUpdate } from "./playback-update.ts";

export interface HistoryVideoUpdate {
    snapshot: VideoSnapshot;
    playback: PlaybackUpdate;
}
