import assert from "node:assert/strict";
import { test } from "node:test";
import { loadAllHistory, type HistoryAccess } from "../../../integrations/bilibili/history-source.ts";
import type { BilibiliAccountStatus } from "../../../integrations/bilibili/models/account.ts";

function access() {
    let status: BilibiliAccountStatus = { integration: "bilibili", accountId: "1", approvedAt: 1, revision: 0,
        historyCursor: null, historySeenCursors: [], historyStopReason: "", historyPages: 0 };
    const store: HistoryAccess = {
        async loadAccountStatus() { return status; },
        async applyUpdates(next) { status = next; },
    };
    return { store, current: () => status };
}

const nav = { code: 0, data: { isLogin: true, mid: 1, uname: "One" } };
const page = { code: 0, data: { list: [{ history: { business: "live" } }], cursor: { max: 5, view_at: 100, business: "live" } } };

test("load all follows cursors through unsupported pages and stops at empty history", async (context) => {
    const state = access();
    const cursors: string[] = [];
    context.mock.method(globalThis, "fetch", async (input: string | URL | Request) => {
        const url = new URL(String(input));
        if (url.pathname.endsWith("/nav")) return new Response(JSON.stringify(nav));
        cursors.push(url.searchParams.get("max")!);
        return new Response(JSON.stringify(cursors.length === 1 ? page : { code: 0, data: { list: [] } }));
    });
    const progress: number[] = [];
    await loadAllHistory(state.store, async (result) => { progress.push(result.accountStatus.historyPages); }, () => false);
    assert.deepEqual(cursors, ["0", "5"]);
    assert.deepEqual(progress, [1, 2]);
    assert.equal(state.current().historyCursor, null);
});

test("stopping after a saved page leaves its cursor available for resume", async (context) => {
    const state = access();
    let stopped = false;
    let requests = 0;
    context.mock.method(globalThis, "fetch", async (input: string | URL | Request) => {
        const isHistory = String(input).includes("history/cursor");
        if (isHistory) requests++;
        return new Response(JSON.stringify(isHistory ? page : nav));
    });
    await loadAllHistory(state.store, async () => { stopped = true; }, () => stopped);
    assert.equal(requests, 1);
    assert.equal(state.current().historyCursor?.max, 5);
});

test("a later-page failure preserves the committed cursor and stops loading", async (context) => {
    const state = access();
    let requests = 0;
    context.mock.method(globalThis, "fetch", async (input: string | URL | Request) => {
        if (!String(input).includes("history/cursor")) return new Response(JSON.stringify(nav));
        requests++;
        return new Response(JSON.stringify(requests === 1 ? page : { code: -412 }));
    });
    await assert.rejects(loadAllHistory(state.store, async () => {}, () => false), /-412/);
    assert.equal(requests, 2);
    assert.equal(state.current().historyPages, 1);
    assert.equal(state.current().historyCursor?.max, 5);
});
