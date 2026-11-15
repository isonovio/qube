import type { ItemIntegration } from "../../src/data/models/integration.ts";
import {
    reconcileMetadata,
    type VideoSnapshot,
} from "./models/video-refresh.ts";
import { reconcileStatus } from "./models/video-status.ts";
import type { BilibiliVideo, BilibiliVideoStatus } from "./models/video.ts";

export const bilibiliVideoIntegration = {
    reconcileMetadata,
    reconcileStatus,
} satisfies ItemIntegration<BilibiliVideo, BilibiliVideoStatus, VideoSnapshot>;
