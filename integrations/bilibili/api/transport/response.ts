export function object(value: unknown): Record<string, unknown> {
    return value !== null && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

export function responseData(payload: unknown, describe: (code: number | null) => string): unknown {
    const response = object(payload);
    if (response.code !== 0) throw new Error(describe(typeof response.code === "number" ? response.code : null));
    return response.data;
}

export function unexpectedCode(code: number | null): string {
    return code !== null && Number.isFinite(code) ? `Bilibili returned error ${code}. Try again later.` : "Unexpected Bilibili response.";
}
