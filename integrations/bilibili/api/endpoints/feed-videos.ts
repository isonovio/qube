import * as z from "zod/mini";

import { bvidSchema, imageUrl, nonBlankSchema, secondsToTime } from "#integrations/bilibili/api/schemas/fields.ts";
import { request } from "#integrations/bilibili/api/transport/request.ts";
import { responseData } from "#integrations/bilibili/api/transport/response.ts";
import { signWbi } from "#integrations/bilibili/api/transport/wbi.ts";

export type FeedUpload = {
    bvid: string;
    title: string;
    thumbnailUrl: string | null;
    publishedAt: number;
};

export type FeedUploadPage = {
    videos: FeedUpload[];
    page: number;
    total: number;
    hasMore: boolean;
    pageSize: number;
};

const listSchema = z.object({
    page: z.object({ pn: z.optional(z.unknown()), ps: z.optional(z.unknown()), count: z.int().check(z.gte(0)) }),
    list: z.object({ vlist: z.array(z.unknown()) }),
});
const uploadSchema = z.object({ bvid: bvidSchema, title: nonBlankSchema, created: z.int(), pic: z.optional(z.unknown()) });

// The page Bilibili returned must be the one asked for, and as full as its total allows.
function parseList(data: unknown, page: number, pageSize: number): { total: number; rows: unknown[] } {
    const list = listSchema.safeParse(data);
    const expected = list.success ? Math.min(pageSize, Math.max(0, list.data.page.count - (page - 1) * pageSize)) : 0;
    if (!list.success || list.data.page.pn !== page || list.data.page.ps !== pageSize || list.data.list.vlist.length !== expected) {
        throw new Error("Bilibili returned an incomplete video page. Retry loading latest videos.");
    }
    return { total: list.data.page.count, rows: list.data.list.vlist };
}

function parseUpload(value: unknown): FeedUpload {
    const row = uploadSchema.safeParse(value);
    const publishedAt = row.success ? secondsToTime(row.data.created) : null;
    if (!row.success || publishedAt === null) throw new Error("Bilibili returned invalid feed video metadata.");
    return { bvid: row.data.bvid, title: row.data.title, thumbnailUrl: imageUrl(row.data.pic), publishedAt };
}

export function normalizeFeedVideos(payload: unknown, page: number, pageSize: number = 30): FeedUploadPage {
    const data = responseData(payload, (code) => `Could not load feed videos (Bilibili code ${code ?? "unknown"}). Try again later.`);
    const { total, rows } = parseList(data, page, pageSize);
    const videos = rows.map(parseUpload);
    if (new Set(videos.map((video) => video.bvid)).size !== videos.length) throw new Error("Bilibili returned duplicate videos in a page.");
    return { videos, page, total, hasMore: page * pageSize < total, pageSize };
}

export async function fetchFeedUploads(mid: string, page: number, pageSize: number, signingKeys: string): Promise<FeedUploadPage> {
    if (!/^\d+$/.test(mid) || !Number.isSafeInteger(page) || page < 1) throw new Error("Invalid feed or video page.");
    const query = signWbi({ mid, pn: String(page), ps: String(pageSize), order: "pubdate" }, signingKeys, Math.floor(Date.now() / 1000));
    return normalizeFeedVideos(await request(`https://api.bilibili.com/x/space/wbi/arc/search?${query}`), page, pageSize);
}
