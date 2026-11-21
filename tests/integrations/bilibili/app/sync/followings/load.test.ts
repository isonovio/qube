import { feedKey } from "../../../../../../src/data/models/feed.ts";
import assert from "node:assert/strict";
import { test } from "node:test";
import { loadFollowings } from "../../../../../../integrations/bilibili/app/sync/followings/load.ts";
import { type FollowingsAccess } from "../../../../../../integrations/bilibili/data/access/followings.ts";
import type { BilibiliAccountStatus } from "../../../../../../integrations/bilibili/data/models/account.ts";
const nav = { code: 0, data: { isLogin: true, mid: 1, uname: "One" } };
function page(ids: number[], total: number) {
    return {
        code: 0,
        data: { total, list: ids.map((mid) => ({ mid, uname: String(mid) })) },
    };
}
function access(known: boolean = true) {
    let writes = 0;
    const status: BilibiliAccountStatus = {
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
    const store: FollowingsAccess = {
        async loadAccountStatus() {
            return known ? status : null;
        },
        async applyUpdates(identity, next, feeds) {
            assert.deepEqual(identity, { integration: "bilibili", id: "1" });
            writes++;
            assert.deepEqual(
                next.followings.feedIds,
                feeds.map((feed) => feedKey(feed.identity)),
            );
        },
    };
    return { store, writes: () => writes };
}
test("followings persist once after the whole list and matching account checks", async (context) => {
    const responses = [nav, page([10], 2), nav, page([20], 2), nav];
    context.mock.method(globalThis, "fetch", async () => new Response(JSON.stringify(responses.shift())));
    const state = access();
    const progress: number[] = [];
    const result = await loadFollowings(
        state.store,
        (loaded) => {
            assert.equal(state.writes(), 0);
            progress.push(loaded);
        },
        () => false,
    );
    assert.equal(result?.count, 2);
    assert.equal(state.writes(), 1);
    assert.deepEqual(progress, [1, 2]);
});
test("unknown and switched accounts cannot commit follows", async (context) => {
    let responses: unknown[] = [nav];
    context.mock.method(globalThis, "fetch", async () => new Response(JSON.stringify(responses.shift())));
    const unknown = access(false);
    await assert.rejects(
        loadFollowings(
            unknown.store,
            () => {},
            () => false,
        ),
        /Confirm/,
    );
    const state = access();
    responses = [nav, page([10], 1), { code: 0, data: { isLogin: true, mid: 2 } }];
    await assert.rejects(
        loadFollowings(
            state.store,
            () => {},
            () => false,
        ),
        /account changed/,
    );
    assert.equal(state.writes(), 0);
});
test("truncated, repeated, changing-total and failed pages leave saved follows unchanged", async (context) => {
    let responses: unknown[] = [];
    context.mock.method(globalThis, "fetch", async () => new Response(JSON.stringify(responses.shift())));
    for (const last of [page([], 2), page([10], 2), page([20], 3), { code: -412 }]) {
        responses = [nav, page([10], 2), nav, last];
        const state = access();
        await assert.rejects(
            loadFollowings(
                state.store,
                () => {},
                () => false,
            ),
        );
        assert.equal(state.writes(), 0);
    }
});
test("stopping and a verified empty list have distinct outcomes", async (context) => {
    let responses: unknown[] = [nav, page([10], 2), nav];
    context.mock.method(globalThis, "fetch", async () => new Response(JSON.stringify(responses.shift())));
    let stopped = false;
    const state = access();
    assert.equal(
        await loadFollowings(
            state.store,
            () => {
                stopped = true;
            },
            () => stopped,
        ),
        null,
    );
    assert.equal(state.writes(), 0);
    responses = [nav, page([], 0), nav];
    assert.equal(
        (
            await loadFollowings(
                state.store,
                () => {},
                () => false,
            )
        )?.count,
        0,
    );
    assert.equal(state.writes(), 1);
});
test("automatic follow refresh reuses recent coverage but manual refresh still fetches", async (context) => {
    const state = access();
    const status = await state.store.loadAccountStatus({
        id: "1",
        integration: "bilibili",
    });
    status!.followings.fetchedAt = Date.now();
    status!.followings.feedIds = ['["bilibili","10"]'];
    let requests = 0;
    context.mock.method(globalThis, "fetch", async (input: string) => {
        requests++;
        return Response.json(input.includes("/nav") ? nav : page([10], 1));
    });
    assert.equal(
        (
            await loadFollowings(
                state.store,
                () => {},
                () => false,
                3600000,
            )
        )?.count,
        1,
    );
    assert.equal(requests, 1);
    assert.equal(state.writes(), 0);
    await loadFollowings(
        state.store,
        () => {},
        () => false,
    );
    assert.equal(requests, 4);
    assert.equal(state.writes(), 1);
});
