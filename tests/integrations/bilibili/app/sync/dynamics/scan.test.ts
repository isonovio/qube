import assert from "node:assert/strict";
import { test } from "node:test";

import { advanceScan, planScan, type ScanPage } from "#integrations/bilibili/app/sync/dynamics/scan.ts";
import type { DynamicsStatus, DynamicsUpdate } from "#integrations/bilibili/data/models/account.ts";

const day = 24 * 3600000;
const now = 100 * day;
const since = now - 7 * day;

function page(fields: Partial<ScanPage> = {}): ScanPage {
    return { ids: ["1"], nextOffset: "next", latestActivityAt: now - day, videos: [{ activityAt: now - day }], ...fields };
}

test("planning resumes an unfinished scan, then catches up, then extends backwards, then stops", () => {
    const pending: DynamicsUpdate = { mode: "older", endAt: now, targetAt: since, oldestAt: now - day, offset: "saved", seenOffsets: ["saved"] };
    assert.equal(planScan({ coverage: null, pending }, now, since), pending);
    assert.deepEqual(planScan({ coverage: null, pending: null }, now, since), { mode: "recent", endAt: now, targetAt: since, oldestAt: now, offset: null, seenOffsets: [] });
    const stale = { startAt: now - 2 * day, endAt: now - day, olderOffset: "older" };
    assert.deepEqual(planScan({ coverage: stale, pending: null }, now, since), { mode: "recent", endAt: now, targetAt: now - day, oldestAt: now, offset: null, seenOffsets: [] });
    const short = { ...stale, endAt: now };
    assert.deepEqual(planScan({ coverage: short, pending: null }, now, since), {
        mode: "older",
        endAt: now,
        targetAt: since,
        oldestAt: now - 2 * day,
        offset: "older",
        seenOffsets: [],
    });
    assert.equal(planScan({ coverage: { ...short, olderOffset: null }, pending: null }, now, since), null);
    assert.equal(planScan({ coverage: { ...short, startAt: since }, pending: null }, now, since), null);
});

test("a page short of the target keeps the scan pending and leaves coverage alone", () => {
    const coverage = { startAt: now - 2 * day, endAt: now - day, olderOffset: "older" };
    const update = planScan({ coverage, pending: null }, now, since)!;
    const next = advanceScan({ coverage, pending: null }, update, page({ latestActivityAt: now, videos: [{ activityAt: now - 3600000 }, {}] }));
    assert.equal(next.coverage, coverage);
    assert.deepEqual(next.pending, { ...update, oldestAt: now - 3600000, offset: "next", seenOffsets: ["next"] });
});

test("the first scan establishes the whole window, a catch-up moves only its end, and an older scan moves only its start", () => {
    const first = planScan({ coverage: null, pending: null }, now, since)!;
    const initial = advanceScan({ coverage: null, pending: null }, first, page({ latestActivityAt: since - 1, videos: [{ activityAt: since - 1 }] }));
    assert.deepEqual(initial, { pending: null, coverage: { endAt: now, startAt: since - 1, olderOffset: "next" } });

    const coverage = { startAt: now - 2 * day, endAt: now - day, olderOffset: "older" };
    const recent = planScan({ coverage, pending: null }, now, since)!;
    assert.deepEqual(advanceScan({ coverage, pending: null }, recent, page({ latestActivityAt: now - 2 * day })).coverage, { ...coverage, endAt: now });

    const current = { ...coverage, endAt: now };
    const older = planScan({ coverage: current, pending: null }, now, since)!;
    const ended = advanceScan({ coverage: current, pending: null }, older, page({ nextOffset: null, latestActivityAt: now - 3 * day, videos: [{ activityAt: now - 3 * day }] }));
    assert.deepEqual(ended.coverage, { endAt: now, startAt: since, olderOffset: null });
});

test("undated pages and repeated offsets cannot advance a scan", () => {
    const update = planScan({ coverage: null, pending: null }, now, since)!;
    const status: DynamicsStatus = { coverage: null, pending: null };
    assert.throws(() => advanceScan(status, update, page({ latestActivityAt: null })), /usable dates/);
    assert.deepEqual(advanceScan(status, update, page({ ids: [], videos: [], latestActivityAt: null, nextOffset: null })).pending, null);
    assert.throws(() => advanceScan(status, { ...update, seenOffsets: ["next"] }, page({ latestActivityAt: now })), /repeated/);
    assert.throws(() => advanceScan(status, { ...update, offset: "next" }, page({ latestActivityAt: now })), /repeated/);
});
