export async function request(url: string): Promise<unknown> {
    let response: Response;
    try {
        response = await fetch(url, {
            credentials: "include",
            cache: "no-store",
            signal: AbortSignal.timeout(15000),
        });
    } catch {
        throw new Error(
            "Could not reach Bilibili within 15 seconds. Check your connection and Qube’s site access, then retry.",
        );
    }
    if (!response.ok)
        throw new Error(
            `Bilibili returned HTTP ${response.status}. Try again later.`,
        );
    let payload: unknown;
    try {
        payload = await response.json();
    } catch {
        throw new Error(
            "Bilibili returned an unreadable response. Try again later.",
        );
    }
    return payload;
}
