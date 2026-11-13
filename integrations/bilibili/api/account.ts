import { request } from "./request.ts";

export type BilibiliAccount = { id: string; name: string | null };

function object(value: unknown): Record<string, unknown> {
    return value !== null && typeof value === "object" && !Array.isArray(value)
        ? value as Record<string, unknown> : {};
}

export function normalizeAccount(payload: unknown): BilibiliAccount {
    const response = object(payload);
    const data = object(response.data);
    if (response.code === -101 || (response.code === 0 && data.isLogin === false)) {
        throw new Error("Sign in to Bilibili in this browser profile, then try again.");
    }
    if (response.code !== 0) throw new Error("Could not verify the signed-in Bilibili account. Try again later.");
    if (data.isLogin !== true || typeof data.mid !== "number" || !Number.isSafeInteger(data.mid) || data.mid <= 0) {
        throw new Error("Bilibili returned an invalid account identity. History was not accepted.");
    }
    return { id: String(data.mid), name: typeof data.uname === "string" ? data.uname : null };
}

export async function fetchAccount(): Promise<BilibiliAccount> {
    return normalizeAccount(await request("https://api.bilibili.com/x/web-interface/nav"));
}
