import { type FollowingsResponse, followingsSchema } from "#integrations/bilibili/api/schemas/followings.ts";
import { request } from "#integrations/bilibili/api/transport/request.ts";
import { responseData } from "#integrations/bilibili/api/transport/response.ts";

export function normalizeFollowings(payload: unknown): FollowingsResponse {
    const data = responseData(payload, (code) =>
        code === -101 ? "Sign in to Bilibili, then load followed feeds again." : `Could not load followed feeds (Bilibili code ${code ?? "unknown"}).`,
    );
    const parsed = followingsSchema.safeParse(data);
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
