import type { DynamicsCoverage, DynamicsStatus, DynamicsUpdate } from "#integrations/bilibili/data/models/account.ts";

// The part of a fetched dynamics page that decides how a scan proceeds.
export interface ScanPage {
    readonly ids: readonly string[];
    readonly nextOffset: string | null;
    readonly latestActivityAt: number | null;
    readonly videos: readonly { readonly activityAt?: number }[];
}

// What to fetch next: an unfinished scan first, then activity newer than the covered window, then older activity until the window reaches `since`.
export function planScan(dynamics: DynamicsStatus, now: number, since: number): DynamicsUpdate | null {
    if (dynamics.pending) return dynamics.pending;
    const coverage = dynamics.coverage;
    if (!coverage || coverage.endAt < now) return { mode: "recent", endAt: now, targetAt: coverage?.endAt ?? since, oldestAt: now, offset: null, seenOffsets: [] };
    if (coverage.startAt > since && coverage.olderOffset !== null) {
        return { mode: "older", endAt: coverage.endAt, targetAt: since, oldestAt: coverage.startAt, offset: coverage.olderOffset, seenOffsets: [] };
    }
    return null;
}

// A finished recent scan moves the end of the window; a finished older scan, or the first scan, sets its start and where to continue from.
function completedCoverage(coverage: DynamicsCoverage | null, update: DynamicsUpdate, oldestAt: number, olderOffset: string | null): DynamicsCoverage {
    const reached = { startAt: Math.min(oldestAt, update.targetAt), olderOffset };
    if (!coverage) return { endAt: update.endAt, ...reached };
    return update.mode === "recent" ? { ...coverage, endAt: update.endAt } : { ...coverage, ...reached };
}

// The dynamics status after one page of a scan. Coverage only changes when the scan reaches its target or the feed ends.
export function advanceScan(dynamics: DynamicsStatus, update: DynamicsUpdate, page: ScanPage): DynamicsStatus {
    if (page.ids.length && page.latestActivityAt === null) throw new Error("Bilibili returned dynamics without usable dates. Coverage was not advanced; retry refresh.");
    const oldestAt = Math.min(update.oldestAt, ...page.videos.map((video) => video.activityAt ?? update.oldestAt));
    const reachedTarget = page.latestActivityAt !== null && page.latestActivityAt < update.targetAt;
    if (page.nextOffset === null || reachedTarget) return { ...dynamics, pending: null, coverage: completedCoverage(dynamics.coverage, update, oldestAt, page.nextOffset) };
    if (page.nextOffset === update.offset || update.seenOffsets.includes(page.nextOffset)) throw new Error("Bilibili repeated dynamics pagination. Coverage was not advanced.");
    return { ...dynamics, pending: { ...update, oldestAt, offset: page.nextOffset, seenOffsets: [...update.seenOffsets, page.nextOffset] } };
}
