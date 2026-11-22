// A plausible time in epoch milliseconds.
export function isTimestamp(value: number | null | undefined): value is number {
    return value !== null && value !== undefined && Number.isSafeInteger(value) && value >= 0 && value <= 8.64e15;
}
