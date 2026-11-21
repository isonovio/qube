// Legacy records are validated here before their fields move into the current shape.
export function object(value: unknown): Record<string, any> {
    if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Invalid persisted Bilibili record.");
    return value as Record<string, any>;
}
