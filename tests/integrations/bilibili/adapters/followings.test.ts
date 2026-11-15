import assert from "node:assert/strict";
import { test } from "node:test";
import {
    loadFollowings,
    type FollowingsAccess,
} from "../../../../integrations/bilibili/adapters/followings.ts";
import type { BilibiliAccountStatus } from "../../../../integrations/bilibili/models/account.ts";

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
        integration: "bilibili",
        accountId: "1",
        approvedAt: 1,
        revision: 0,
        historyCursor: null,
        historySeenCursors: [],
        historyPages: 0,
        historyStopReason: "",
    };
    const store: FollowingsAccess = {
        async loadAccountStatus() {
            return known ? status : null;
        },
        async applyUpdates(next, feeds) {
            writes++;
            assert.deepEqual(
                next.followedFeedIds,
                feeds.map((feed) => feed.id),
            );
        },
    };
    return { store, writes: () => writes };
}

test("followings persist once after the whole list and matching account checks", async (context) => {
    const responses = [nav, page([10], 2), nav, page([20], 2), nav];
    context.mock.method(
        globalThis,
        "fetch",
        async () => new Response(JSON.stringify(responses.shift())),
    );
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
    context.mock.method(
        globalThis,
        "fetch",
        async () => new Response(JSON.stringify(responses.shift())),
    );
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
    responses = [
        nav,
        page([10], 1),
        { code: 0, data: { isLogin: true, mid: 2 } },
    ];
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
    context.mock.method(
        globalThis,
        "fetch",
        async () => new Response(JSON.stringify(responses.shift())),
    );
    for (const last of [
        page([], 2),
        page([10], 2),
        page([20], 3),
        { code: -412 },
    ]) {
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
    context.mock.method(
        globalThis,
        "fetch",
        async () => new Response(JSON.stringify(responses.shift())),
    );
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
        name: "One",
    });
    status!.followingsFetchedAt = Date.now();
    status!.followedFeedIds = ["bilibili:up:10"];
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
