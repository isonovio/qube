export function object(value: unknown): Record<string, unknown> {
    return value !== null && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

// The data of a successful response. describe turns Bilibili's failure code into the message to report.
export function responseData(payload: unknown, describe: (code: unknown) => string): unknown {
    const response = object(payload);
    if (response.code !== 0) throw new Error(describe(response.code));
    return response.data;
}

export function unexpectedCode(code: unknown): string {
    return typeof code === "number" && Number.isFinite(code) ? `Bilibili returned error ${code}. Try again later.` : "Unexpected Bilibili response.";
}
