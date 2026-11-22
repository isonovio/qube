import type { PlaybackUpdate } from "./playback-update.ts";
import type { VideoSnapshot } from "./video-snapshot.ts";

export interface HistoryVideoUpdate {
    snapshot: VideoSnapshot;
    playback: PlaybackUpdate;
}
