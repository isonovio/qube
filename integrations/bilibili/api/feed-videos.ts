import { request } from "./request.ts";
import { fetchWbiKeys, signWbi } from "./wbi.ts";
import type { BilibiliUp } from "../models/feed.ts";
import { videoId } from "../models/video.ts";
import type { VideoSnapshot } from "../models/video-refresh.ts";

export type FeedVideoPage = { videos: VideoSnapshot[]; page: number; total: number; hasMore: boolean; pageSize?: number };

function object(value: unknown): Record<string, unknown> {
    return value !== null && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

export function normalizeFeedVideos(payload: unknown, feed: BilibiliUp, page: number, fetchedAt: number, pageSize: number = 30): FeedVideoPage {
    const response = object(payload);
    if (response.code !== 0) throw new Error(`Could not load feed videos (Bilibili code ${response.code ?? "unknown"}). Try again later.`);
    const data = object(response.data);
    const paging = object(data.page);
    const rows = object(data.list).vlist;
    if (paging.pn !== page || paging.ps !== pageSize || typeof paging.count !== "number"
        || !Number.isSafeInteger(paging.count) || paging.count < 0 || !Array.isArray(rows)
        || rows.length !== Math.min(pageSize, Math.max(0, paging.count - (page - 1) * pageSize))) {
        throw new Error("Bilibili returned an incomplete video page. Retry loading latest videos.");
    }
    const videos = rows.map((value): VideoSnapshot => {
        const row = object(value);
        if (typeof row.bvid !== "string" || !/^BV[0-9A-Za-z]+$/.test(row.bvid)
            || typeof row.title !== "string" || !row.title.trim()
            || typeof row.created !== "number" || !Number.isSafeInteger(row.created) || row.created <= 0 || row.created > 8.64e12) {
            throw new Error("Bilibili returned invalid feed video metadata.");
        }
        return {
            id: videoId(row.bvid), type: "bilibili_video", bvid: row.bvid, fetchedAt,
            metadata: {
                url: `https://www.bilibili.com/video/${row.bvid}/`, title: row.title,
                thumbnailUrl: typeof row.pic === "string" && /^(https?:)?\/\//.test(row.pic)
                    ? row.pic.replace(/^http:/, "https:").replace(/^\/\//, "https://") : null,
                publishedAt: row.created * 1000,
            },
            creators: [feed], creatorsComplete: false, parts: [], partsComplete: false,
        };
    });
    if (new Set(videos.map((video) => video.id)).size !== videos.length) throw new Error("Bilibili returned duplicate videos in a page.");
    return { videos, page, total: paging.count, hasMore: page * pageSize < paging.count, pageSize };
}

export async function fetchFeedVideos(feed: BilibiliUp, page: number, pageSize: number = 50, signingKeys?: string): Promise<FeedVideoPage> {
    if (!/^\d+$/.test(feed.mid) || !Number.isSafeInteger(page) || page < 1) throw new Error("Invalid feed or video page.");
    const keys = signingKeys ?? await fetchWbiKeys();
    const fetchedAt = Date.now();
    const query = signWbi({ mid: feed.mid, pn: String(page), ps: String(pageSize), order: "pubdate" }, keys, Math.floor(fetchedAt / 1000));
    return normalizeFeedVideos(await request(`https://api.bilibili.com/x/space/wbi/arc/search?${query}`), feed, page, fetchedAt, pageSize);
}

export function createFeedVideoLoader(): typeof fetchFeedVideos {
    let keys: Promise<string> | undefined;
    return async (feed, page, pageSize = 50) => {
        keys ??= fetchWbiKeys();
        return fetchFeedVideos(feed, page, pageSize, await keys);
    };
}
