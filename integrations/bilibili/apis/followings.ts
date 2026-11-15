import { object } from "./response.ts";
import { request } from "./request.ts";

export type Following = {
    mid: string;
    name: string;
    thumbnailUrl: string | null;
};
export type FollowingPage = { feeds: Following[]; total: number };

export function normalizeFollowings(payload: unknown): FollowingPage {
    const response = object(payload);
    if (response.code === -101)
        throw new Error("Sign in to Bilibili, then load followed feeds again.");
    if (response.code !== 0)
        throw new Error(
            `Could not load followed feeds (Bilibili code ${response.code ?? "unknown"}).`,
        );
    const data = object(response.data);
    if (
        !Array.isArray(data.list) ||
        typeof data.total !== "number" ||
        !Number.isSafeInteger(data.total) ||
        data.total < 0
    ) {
        throw new Error(
            "Bilibili returned an incomplete follow list. Saved follows were not changed.",
        );
    }
    const feeds = data.list.map((value) => {
        const row = object(value);
        if (
            typeof row.mid !== "number" ||
            !Number.isSafeInteger(row.mid) ||
            row.mid <= 0 ||
            typeof row.uname !== "string" ||
            !row.uname.trim()
        )
            throw new Error("Bilibili returned an invalid followed creator.");
        const thumbnail =
            typeof row.face === "string" && /^(https?:)?\/\//.test(row.face)
                ? row.face
                      .replace(/^http:/, "https:")
                      .replace(/^\/\//, "https://")
                : null;
        return {
            mid: String(row.mid),
            name: row.uname,
            thumbnailUrl: thumbnail,
        };
    });
    return { feeds, total: data.total };
}

export async function fetchFollowings(
    accountId: string,
    page: number,
): Promise<FollowingPage> {
    const url = new URL("https://api.bilibili.com/x/relation/followings");
    url.searchParams.set("vmid", accountId);
    url.searchParams.set("pn", String(page));
    url.searchParams.set("ps", "50");
    url.searchParams.set("order", "desc");
    return normalizeFollowings(await request(url.toString()));
}
