import { type VideoDetails, videoDetailsSchema } from "#integrations/bilibili/api/schemas/video.ts";
import { request } from "#integrations/bilibili/api/transport/request.ts";
import { object } from "#integrations/bilibili/api/transport/response.ts";

export function normalizeVideo(payload: unknown, identifier: string): VideoDetails {
    const response = object(payload);
    if (response.code === -101) throw new Error("Sign in to Bilibili in this Brave profile, then try again.");
    if (response.code === -404 || response.code === 62002) throw new Error("This video is unavailable or private.");
    if (response.code !== 0) {
        throw new Error(typeof response.code === "number" ? `Bilibili returned error ${response.code}. Try again later.` : "Unexpected Bilibili response.");
    }
    const parsed = videoDetailsSchema.safeParse(response.data);
    if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "Unexpected Bilibili video details.");
    const raw = parsed.data;
    if (raw.bvid !== identifier) throw new Error("Bilibili returned details for a different video.");
    if (raw.rights.is_cooperation === 1 && !raw.staff?.length) {
        throw new Error("Bilibili did not return the creators for this collaboration.");
    }
    const parts = raw.pages.toSorted((a, b) => a.page - b.page);
    if (raw.videos !== parts.length || new Set(parts.map((part) => part.cid)).size !== parts.length || parts.some((part, index) => part.page !== index + 1)) {
        throw new Error("Bilibili returned an incomplete or inconsistent part list.");
    }
    return raw;
}

export async function fetchVideo(identifier: string): Promise<VideoDetails> {
    if (!/^BV[0-9A-Za-z]+$/.test(identifier)) throw new Error("Invalid Bilibili video ID.");
    const payload = await request(`https://api.bilibili.com/x/web-interface/view?bvid=${identifier}`);
    return normalizeVideo(payload, identifier);
}
