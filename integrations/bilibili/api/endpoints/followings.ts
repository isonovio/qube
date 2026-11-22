import { followingsSchema, type FollowingsResponse } from "#integrations/bilibili/api/schemas/followings.ts";
import { request } from "#integrations/bilibili/api/transport/request.ts";
import { object } from "#integrations/bilibili/api/transport/response.ts";

export function normalizeFollowings(payload: unknown): FollowingsResponse {
    const response = object(payload);
    if (response.code === -101) throw new Error("Sign in to Bilibili, then load followed feeds again.");
    if (response.code !== 0) throw new Error(`Could not load followed feeds (Bilibili code ${response.code ?? "unknown"}).`);
    const parsed = followingsSchema.safeParse(response.data);
    if (!parsed.success) throw new Error(parsed.error.issues[0]!.message);
    return parsed.data;
}

export async function fetchFollowings(accountId: string, page: number): Promise<FollowingsResponse> {
    const url = new URL("https://api.bilibili.com/x/relation/followings");
    url.searchParams.set("vmid", accountId);
    url.searchParams.set("pn", String(page));
    url.searchParams.set("ps", "50");
    url.searchParams.set("order", "desc");
    return normalizeFollowings(await request(url.toString()));
}
