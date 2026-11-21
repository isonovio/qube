import assert from "node:assert/strict";
import { test } from "node:test";
import { loadAllHistory } from "../../../../../../integrations/bilibili/app/sync/history/load-all.ts";
import { refreshHistory } from "../../../../../../integrations/bilibili/app/sync/history/refresh.ts";
import { type HistoryAccess } from "../../../../../../integrations/bilibili/data/access/history.ts";
import type { BilibiliAccountStatus } from "../../../../../../integrations/bilibili/data/models/account.ts";
function access() {
    let status: BilibiliAccountStatus = {
        revision: 0,
        history: {
            latestViewedAt: null,
            cursor: null,
            seenCursors: [],
            pages: 0,
            stopReason: "",
        },
        followings: {
            feedIds: [],
            fetchedAt: null,
        },
        dynamics: {
            coverage: null,
            pending: null,
        },
    };
    const store: HistoryAccess = {
        async loadAccountStatus() {
            return status;
        },
        async applyUpdates(identity, next) {
            assert.deepEqual(identity, { integration: "bilibili", id: "1" });
            status = next;
        },
    };
    return { store, current: () => status };
}
const nav = { code: 0, data: { isLogin: true, mid: 1, uname: "One" } };
const page = {
    code: 0,
    data: {
        list: [{ history: { business: "live" } }],
        cursor: { max: 5, view_at: 100, business: "live" },
    },
};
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
    await loadAllHistory(
        state.store,
        async (result) => {
            progress.push(result.accountStatus.history.pages);
        },
        () => false,
    );
    assert.deepEqual(cursors, ["0", "5"]);
    assert.deepEqual(progress, [1, 2]);
    assert.equal(state.current().history.cursor, null);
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
    await loadAllHistory(
        state.store,
        async () => {
            stopped = true;
        },
        () => stopped,
    );
    assert.equal(requests, 1);
    assert.equal(state.current().history.cursor?.max, 5);
});
test("a later-page failure preserves the committed cursor and stops loading", async (context) => {
    const state = access();
    let requests = 0;
    context.mock.method(globalThis, "fetch", async (input: string | URL | Request) => {
        if (!String(input).includes("history/cursor")) return new Response(JSON.stringify(nav));
        requests++;
        return new Response(JSON.stringify(requests === 1 ? page : { code: -412 }));
    });
    await assert.rejects(
        loadAllHistory(
            state.store,
            async () => {},
            () => false,
        ),
        /-412/,
    );
    assert.equal(requests, 2);
    assert.equal(state.current().history.pages, 1);
    assert.equal(state.current().history.cursor?.max, 5);
});
function historyPage(viewedAt: number, max: number) {
    return {
        code: 0,
        data: {
            list: [
                {
                    title: "Video",
                    view_at: viewedAt,
                    history: {
                        business: "archive",
                        bvid: `BV${max}`,
                        cid: 1,
                        page: 1,
                    },
                },
            ],
            cursor: { max, view_at: viewedAt, business: "archive" },
        },
    };
}
test("catch-up crosses its saved time including ties while retaining older-history progress", async (context) => {
    const state = access();
    await state.store.applyUpdates(
        { integration: "bilibili", id: "1" },
        {
            ...state.current(),
            history: {
                ...state.current().history,
                latestViewedAt: 100000,
                cursor: { max: 99, viewAt: 10, business: "archive" },
                seenCursors: ["saved"],
                pages: 9,
            },
            followings: {
                ...state.current().followings,
            },
            dynamics: {
                coverage: state.current().dynamics.coverage,
                pending: state.current().dynamics.pending,
            },
        },
        [],
    );
    const cursors: string[] = [];
    context.mock.method(globalThis, "fetch", async (input: string | URL | Request) => {
        const url = new URL(String(input));
        if (url.pathname.endsWith("/nav")) return Response.json(nav);
        cursors.push(url.searchParams.get("max")!);
        return Response.json(historyPage([200, 100, 90][cursors.length - 1]!, cursors.length));
    });
    const markers: (number | null)[] = [];
    await refreshHistory(
        state.store,
        async () => {
            markers.push(state.current().history.latestViewedAt);
        },
        () => false,
    );
    assert.deepEqual(cursors, ["0", "1", "2"]);
    assert.deepEqual(markers, [100000, 100000, 200000]);
    assert.equal(state.current().history.cursor?.max, 99);
    assert.equal(state.current().history.pages, 9);
    assert.deepEqual(state.current().history.seenCursors, ["saved"]);
});
test("stopped catch-up keeps its old boundary so retry starts at the newest page", async (context) => {
    const state = access();
    await state.store.applyUpdates(
        { integration: "bilibili", id: "1" },
        {
            ...state.current(),
            history: {
                ...state.current().history,
                latestViewedAt: 100000,
                pages: 1,
            },
            followings: {
                ...state.current().followings,
            },
            dynamics: {
                coverage: state.current().dynamics.coverage,
                pending: state.current().dynamics.pending,
            },
        },
        [],
    );
    const cursors: string[] = [];
    context.mock.method(globalThis, "fetch", async (input: string | URL | Request) => {
        const url = new URL(String(input));
        if (url.pathname.endsWith("/nav")) return Response.json(nav);
        cursors.push(url.searchParams.get("max")!);
        return Response.json(historyPage(200, 1));
    });
    let stopped = false;
    await refreshHistory(
        state.store,
        async () => {
            stopped = true;
        },
        () => stopped,
    );
    assert.equal(state.current().history.latestViewedAt, 100000);
    stopped = false;
    await refreshHistory(
        state.store,
        async () => {
            stopped = true;
        },
        () => stopped,
    );
    assert.deepEqual(cursors, ["0", "0"]);
});
test("first automatic history load establishes recent and older cursors with one page", async (context) => {
    const state = access();
    let requests = 0;
    context.mock.method(globalThis, "fetch", async (input: string | URL | Request) => {
        if (String(input).includes("/nav")) return Response.json(nav);
        requests++;
        return Response.json(historyPage(200, 1));
    });
    await refreshHistory(
        state.store,
        async () => {},
        () => false,
    );
    assert.equal(requests, 1);
    assert.equal(state.current().history.latestViewedAt, 200000);
    assert.equal(state.current().history.cursor?.max, 1);
    assert.equal(state.current().history.pages, 1);
});
test("automatic history never fetches history for an unknown account", async (context) => {
    context.mock.method(globalThis, "fetch", async (input: string | URL | Request) => {
        assert.ok(String(input).includes("/nav"));
        return Response.json(nav);
    });
    await assert.rejects(
        refreshHistory(
            {
                async loadAccountStatus() {
                    return null;
                },
                async applyUpdates() {
                    assert.fail("unknown account must not write");
                },
            },
            async () => {},
            () => false,
        ),
        /Confirm this account/,
    );
});
test("failed catch-up retains its boundary and rejects a repeated source cursor", async (context) => {
    const state = access();
    await state.store.applyUpdates(
        { integration: "bilibili", id: "1" },
        {
            ...state.current(),
            history: {
                ...state.current().history,
                latestViewedAt: 100000,
                pages: 2,
            },
            followings: {
                ...state.current().followings,
            },
            dynamics: {
                coverage: state.current().dynamics.coverage,
                pending: state.current().dynamics.pending,
            },
        },
        [],
    );
    let savedPages = 0;
    context.mock.method(globalThis, "fetch", async (input: string | URL | Request) => Response.json(String(input).includes("/nav") ? nav : historyPage(200, 1)));
    await assert.rejects(
        refreshHistory(
            state.store,
            async () => {
                savedPages++;
            },
            () => false,
        ),
        /saved position/,
    );
    assert.equal(savedPages, 1);
    assert.equal(state.current().history.latestViewedAt, 100000);
});
test("older-history requests reject another account's cursor before fetching history", async (context) => {
    const { loadHistory } = await import("../../../../../../integrations/bilibili/app/sync/history/load.ts");
    const state = access();
    const requested: string[] = [];
    context.mock.method(globalThis, "fetch", async (input: string | URL | Request) => {
        requested.push(String(input));
        return Response.json(nav);
    });
    await assert.rejects(loadHistory(state.store, { mode: "older", previous: { identity: { integration: "bilibili", id: "2" }, status: state.current() } }), /account changed/);
    assert.equal(requested.length, 1);
    assert.ok(requested[0]!.endsWith("/nav"));
});
