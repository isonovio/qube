import type { ItemIntegration } from "../../src/data/models/integration.ts";
import { reconcileMetadata, type VideoSnapshot } from "./models/video-refresh.ts";
import { reconcileStatus } from "./models/video-status.ts";
import type { BilibiliVideoMetadata, BilibiliVideoStatus } from "./models/video.ts";

export const bilibiliVideoIntegration = {
    reconcileMetadata,
    reconcileStatus,
} satisfies ItemIntegration<BilibiliVideoMetadata, BilibiliVideoStatus, VideoSnapshot>;
