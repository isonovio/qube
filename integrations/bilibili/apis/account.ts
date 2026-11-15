import { object } from "./response.ts";
import { request } from "./request.ts";

export type BilibiliSession = { id: string; name: string | null };

export function normalizeAccount(payload: unknown): BilibiliSession {
    const response = object(payload);
    const data = object(response.data);
    if (
        response.code === -101 ||
        (response.code === 0 && data.isLogin === false)
    ) {
        throw new Error(
            "Sign in to Bilibili in this browser profile, then try again.",
        );
    }
    if (response.code !== 0)
        throw new Error(
            "Could not verify the signed-in Bilibili account. Try again later.",
        );
    if (
        data.isLogin !== true ||
        typeof data.mid !== "number" ||
        !Number.isSafeInteger(data.mid) ||
        data.mid <= 0
    ) {
        throw new Error(
            "Bilibili returned an invalid account identity. History was not accepted.",
        );
    }
    return {
        id: String(data.mid),
        name: typeof data.uname === "string" ? data.uname : null,
    };
}

export async function fetchAccount(): Promise<BilibiliSession> {
    return normalizeAccount(
        await request("https://api.bilibili.com/x/web-interface/nav"),
    );
}
