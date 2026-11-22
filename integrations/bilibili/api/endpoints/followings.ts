import { followingsSchema } from "../schemas/followings.ts";
import { request } from "../transport/request.ts";
import { object } from "../transport/response.ts";

export type Following = {
    mid: string;
    name: string;
    thumbnailUrl: string | null;
};

export type FollowingPage = { feeds: Following[]; total: number };

export function normalizeFollowings(payload: unknown): FollowingPage {
    const response = object(payload);
    if (response.code === -101) throw new Error("Sign in to Bilibili, then load followed feeds again.");
    if (response.code !== 0) throw new Error(`Could not load followed feeds (Bilibili code ${response.code ?? "unknown"}).`);
    const parsed = followingsSchema.safeParse(response.data);
    if (!parsed.success) throw new Error(parsed.error.issues[0]!.message);
    const data = parsed.data;
    const feeds = data.list.map((row) => {
        const thumbnail = row.face !== null && /^(https?:)?\/\//.test(row.face) ? row.face.replace(/^http:/, "https:").replace(/^\/\//, "https://") : null;
        return {
            mid: String(row.mid),
            name: row.uname,
            thumbnailUrl: thumbnail,
        };
    });
    return { feeds, total: data.total };
}

export async function fetchFollowings(accountId: string, page: number): Promise<FollowingPage> {
    const url = new URL("https://api.bilibili.com/x/relation/followings");
    url.searchParams.set("vmid", accountId);
    url.searchParams.set("pn", String(page));
    url.searchParams.set("ps", "50");
    url.searchParams.set("order", "desc");
    return normalizeFollowings(await request(url.toString()));
}
