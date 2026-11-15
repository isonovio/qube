import { object } from "./response.ts";
import { request } from "./request.ts";
import { signWbi } from "./wbi.ts";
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

export function normalizeFeedVideos(
    payload: unknown,
    page: number,
    pageSize: number = 30,
): FeedUploadPage {
    const response = object(payload);
    if (response.code !== 0)
        throw new Error(
            `Could not load feed videos (Bilibili code ${response.code ?? "unknown"}). Try again later.`,
        );
    const data = object(response.data);
    const paging = object(data.page);
    const rows = object(data.list).vlist;
    if (
        paging.pn !== page ||
        paging.ps !== pageSize ||
        typeof paging.count !== "number" ||
        !Number.isSafeInteger(paging.count) ||
        paging.count < 0 ||
        !Array.isArray(rows) ||
        rows.length !==
            Math.min(
                pageSize,
                Math.max(0, paging.count - (page - 1) * pageSize),
            )
    ) {
        throw new Error(
            "Bilibili returned an incomplete video page. Retry loading latest videos.",
        );
    }
    const videos = rows.map((value): FeedUpload => {
        const row = object(value);
        if (
            typeof row.bvid !== "string" ||
            !/^BV[0-9A-Za-z]+$/.test(row.bvid) ||
            typeof row.title !== "string" ||
            !row.title.trim() ||
            typeof row.created !== "number" ||
            !Number.isSafeInteger(row.created) ||
            row.created <= 0 ||
            row.created > 8.64e12
        ) {
            throw new Error("Bilibili returned invalid feed video metadata.");
        }
        return {
            bvid: row.bvid,
            title: row.title,
            thumbnailUrl:
                typeof row.pic === "string" && /^(https?:)?\/\//.test(row.pic)
                    ? row.pic
                          .replace(/^http:/, "https:")
                          .replace(/^\/\//, "https://")
                    : null,
            publishedAt: row.created * 1000,
        };
    });
    if (new Set(videos.map((video) => video.bvid)).size !== videos.length)
        throw new Error("Bilibili returned duplicate videos in a page.");
    return {
        videos,
        page,
        total: paging.count,
        hasMore: page * pageSize < paging.count,
        pageSize,
    };
}

export async function fetchFeedUploads(
    mid: string,
    page: number,
    pageSize: number,
    signingKeys: string,
): Promise<FeedUploadPage> {
    if (!/^\d+$/.test(mid) || !Number.isSafeInteger(page) || page < 1)
        throw new Error("Invalid feed or video page.");
    const query = signWbi(
        { mid, pn: String(page), ps: String(pageSize), order: "pubdate" },
        signingKeys,
        Math.floor(Date.now() / 1000),
    );
    return normalizeFeedVideos(
        await request(
            `https://api.bilibili.com/x/space/wbi/arc/search?${query}`,
        ),
        page,
        pageSize,
    );
}
