import type { PlaybackEvidence } from "./video.ts";

export interface PlaybackUpdate {
    parts: Record<string, PlaybackEvidence>;
    unattributed: PlaybackEvidence | null;
}
