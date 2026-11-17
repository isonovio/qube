import type { ItemMetadata, ItemStatusView } from "../../../contracts/item.ts";

export type PartPlayback = { duration: number | null; watched: number | null; fraction: number | null };

export function playbackParts(metadata: ItemMetadata, status: ItemStatusView): PartPlayback[] {
    const statuses = status.parts();
    return metadata.parts().map((part, index) => {
        const duration = part.duration !== null && Number.isFinite(part.duration) && part.duration >= 0 ? part.duration : null;
        const position = statuses[index]?.position;
        const watched = position !== null && position !== undefined && Number.isFinite(position) && position >= 0 && (duration === null || position <= duration) ? position : null;
        return { duration, watched, fraction: watched !== null && duration !== null && duration > 0 ? watched / duration : null };
    });
}

export function formatDuration(seconds: number | null): string {
    if (seconds === null || !Number.isFinite(seconds) || seconds < 0) return "—";
    const value = Math.floor(seconds);
    const hours = Math.floor(value / 3600);
    const minutes = Math.floor(value / 60) % 60;
    const remainder = String(value % 60).padStart(2, "0");
    return hours ? `${hours}:${String(minutes).padStart(2, "0")}:${remainder}` : `${minutes}:${remainder}`;
}
