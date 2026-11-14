import assert from "node:assert/strict";
import { test } from "node:test";
import { refreshDynamics, type DynamicsAccess } from "../../../integrations/bilibili/dynamics-source.ts";
import type { BilibiliAccountStatus } from "../../../integrations/bilibili/models/account.ts";

function access(head: string[] = []) {
    let status: BilibiliAccountStatus = { integration: "bilibili", accountId: "1", approvedAt: 1, revision: 0,
        historyCursor: { max: 9, viewAt: 100, business: "archive" }, historySeenCursors: [], historyStopReason: "", historyPages: 3,
        followedFeedIds: ["bilibili:up:10"], dynamicsHeadIds: head };
    const store: DynamicsAccess = {
        async loadAccountStatus() { return status; },
        async applyUpdates(next) { status = next; },
    };
    return { store, current: () => status };
}
const nav = { code: 0, data: { isLogin: true, mid: 1, uname: "One" } };
function page(id: string, next: string | null) {
    return { code: 0, data: { has_more: next !== null, offset: next, items: [{ id_str: id, type: "DYNAMIC_TYPE_WORD" }] } };
}

test("catch-up follows aggregate offsets to the saved boundary and commits its head only at completion", async (context) => {
    const state = access(["1"]);
    const offsets: (string | null)[] = [];
    context.mock.method(globalThis, "fetch", async (input: string) => {
        const url = new URL(input);
        if (url.pathname.endsWith("/nav")) return Response.json(nav);
        offsets.push(url.searchParams.get("offset"));
        return Response.json(offsets.length === 1 ? page("2", "next") : page("1", "older"));
    });
    const heads: (string[] | undefined)[] = [];
    await refreshDynamics(state.store, async () => { heads.push(state.current().dynamicsHeadIds); }, () => false);
    assert.deepEqual(offsets, [null, "next"]);
    assert.deepEqual(heads, [["1"], ["2"]]);
    assert.equal(state.current().historyCursor?.max, 9);
    assert.deepEqual(state.current().followedFeedIds, ["bilibili:up:10"]);
});

test("first load establishes one recent page; stop retains the previous marker", async (context) => {
    let requests = 0;
    context.mock.method(globalThis, "fetch", async (input: string) => {
        if (input.includes("/nav")) return Response.json(nav);
        requests++;
        return Response.json(page("2", "next"));
    });
    const fresh = access();
    await refreshDynamics(fresh.store, async () => {}, () => false);
    assert.equal(requests, 1);
    assert.deepEqual(fresh.current().dynamicsHeadIds, ["2"]);
    const existing = access(["1"]);
    let stopped = false;
    await refreshDynamics(existing.store, async () => { stopped = true; }, () => stopped);
    assert.deepEqual(existing.current().dynamicsHeadIds, ["1"]);
});

test("unknown or changed accounts cannot save personalized dynamics", async (context) => {
    let navs = 0;
    context.mock.method(globalThis, "fetch", async (input: string) => {
        if (!input.includes("/nav")) return Response.json(page("2", null));
        navs++;
        return Response.json(navs === 3 ? { code: 0, data: { isLogin: true, mid: 2 } } : nav);
    });
    const state = access();
    await assert.rejects(refreshDynamics(state.store, async () => {}, () => false), /account changed/);
    assert.equal(state.current().revision, 0);
    await assert.rejects(refreshDynamics({ async loadAccountStatus() { return null; }, async applyUpdates() { assert.fail(); } }, async () => {}, () => false), /Confirm this account/);
});

test("repeated offsets fail without advancing the catch-up boundary", async (context) => {
    const state = access(["1"]);
    let requests = 0;
    context.mock.method(globalThis, "fetch", async (input: string) => {
        if (input.includes("/nav")) return Response.json(nav);
        return Response.json(page(String(++requests + 1), "same"));
    });
    await assert.rejects(refreshDynamics(state.store, async () => {}, () => false), /repeated/);
    assert.equal(state.current().revision, 1);
    assert.deepEqual(state.current().dynamicsHeadIds, ["1"]);
});
