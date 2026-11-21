import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { refreshDynamics } from "../../../../../../integrations/bilibili/app/sync/dynamics/refresh.ts";
import { type DynamicsAccess } from "../../../../../../integrations/bilibili/data/access/dynamics.ts";
import { normalizeAccountStatus, type BilibiliAccountStatus } from "../../../../../../integrations/bilibili/data/models/account.ts";
const now = 1800000000000;
const day = 86400000;
const nav = { code: 0, data: { isLogin: true, mid: 1, uname: "One" } };
function access(fields: Partial<BilibiliAccountStatus> = {}) {
    let status = normalizeAccountStatus(fields);
    const store: DynamicsAccess = {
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
function page(id: number, age: number, next: string | null = String(id)) {
    return {
        code: 0,
        data: {
            has_more: next !== null,
            offset: next,
            items: [
                {
                    id_str: String(id),
                    type: "DYNAMIC_TYPE_AV",
                    modules: {
                        module_author: {
                            mid: 10,
                            name: "Creator",
                            pub_ts: String(Math.floor((now - age) / 1000)),
                        },
                        module_dynamic: {
                            major: {
                                archive: {
                                    bvid: `BVtest${id}`,
                                    title: "Video",
                                },
                            },
                        },
                    },
                },
            ],
        },
    };
}
function responses(context: TestContext, pages: unknown[]) {
    context.mock.method(Date, "now", () => now);
    const offsets: (string | null)[] = [];
    context.mock.method(globalThis, "fetch", async (input: string) => {
        const url = new URL(input);
        if (url.pathname.endsWith("/nav")) return Response.json(nav);
        offsets.push(url.searchParams.get("offset"));
        assert.ok(pages.length, "unexpected extra dynamics request");
        return Response.json(pages.shift());
    });
    return offsets;
}
test("initial dynamics covers seven days and commits timestamps only at completion", async (context) => {
    const state = access();
    const offsets = responses(context, [page(1, 0), page(2, 3 * day), page(3, 8 * day)]);
    const ends: (number | undefined)[] = [];
    await refreshDynamics(
        state.store,
        async () => {
            ends.push(state.current().dynamics.coverage?.endAt);
        },
        () => false,
    );
    assert.deepEqual(offsets, [null, "1", "2"]);
    assert.deepEqual(ends, [undefined, undefined, now]);
    assert.equal(state.current().dynamics.coverage?.startAt, now - 8 * day);
    assert.equal(state.current().dynamics.coverage?.olderOffset, "3");
    assert.equal(state.current().dynamics.pending, null);
});
test("established coverage fetches only from the saved end to now", async (context) => {
    const state = access({
        dynamics: {
            coverage: {
                startAt: now - 10 * day,
                endAt: now - day,
                olderOffset: null,
            },
            pending: null,
        },
    });
    const offsets = responses(context, [page(1, 0), page(2, 2 * day)]);
    await refreshDynamics(
        state.store,
        async () => {},
        () => false,
    );
    assert.deepEqual(offsets, [null, "1"]);
    assert.equal(state.current().dynamics.coverage?.startAt, now - 10 * day);
    assert.equal(state.current().dynamics.coverage?.endAt, now);
});
test("short coverage catches up first then resumes older pages until seven days", async (context) => {
    const state = access({
        dynamics: {
            coverage: {
                startAt: now - 2 * day,
                endAt: now - day,
                olderOffset: "older",
            },
            pending: null,
        },
    });
    const offsets = responses(context, [page(1, 1.5 * day), page(2, 8 * day)]);
    await refreshDynamics(
        state.store,
        async () => {},
        () => false,
    );
    assert.deepEqual(offsets, [null, "older"]);
    assert.equal(state.current().dynamics.coverage?.startAt, now - 8 * day);
    assert.equal(state.current().dynamics.coverage?.endAt, now);
});
test("interrupted scans resume their saved offset without claiming unfinished coverage", async (context) => {
    const state = access();
    const offsets = responses(context, [page(1, day), page(2, 8 * day)]);
    let stopped = false;
    await refreshDynamics(
        state.store,
        async () => {
            stopped = true;
        },
        () => stopped,
    );
    assert.equal(state.current().dynamics.coverage?.endAt, undefined);
    assert.equal(state.current().dynamics.pending?.offset, "1");
    await refreshDynamics(
        state.store,
        async () => {},
        () => false,
    );
    assert.deepEqual(offsets, [null, "1"]);
    assert.equal(state.current().dynamics.coverage?.endAt, now);
});
test("work limit retains a resumable checkpoint and feed exhaustion establishes coverage", async (context) => {
    const state = access();
    const offsets = responses(context, [page(1, day), { code: 0, data: { items: [], has_more: false } }]);
    await assert.rejects(
        refreshDynamics(
            state.store,
            async () => {},
            () => false,
            1,
        ),
        /work limit/,
    );
    assert.equal(state.current().dynamics.coverage?.endAt, undefined);
    await refreshDynamics(
        state.store,
        async () => {},
        () => false,
    );
    assert.deepEqual(offsets, [null, "1"]);
    assert.equal(state.current().dynamics.coverage?.startAt, now - 7 * day);
    assert.equal(state.current().dynamics.coverage?.olderOffset, null);
});
test("unknown dates and repeated offsets cannot advance coverage", async (context) => {
    const state = access();
    responses(context, [
        {
            code: 0,
            data: {
                has_more: true,
                offset: "1",
                items: [{ id_str: "1", type: "DYNAMIC_TYPE_WORD" }],
            },
        },
        page(1, 0),
        page(2, day, "1"),
    ]);
    await assert.rejects(
        refreshDynamics(
            state.store,
            async () => {},
            () => false,
        ),
        /usable dates/,
    );
    assert.equal(state.current().revision, 0);
    await assert.rejects(
        refreshDynamics(
            state.store,
            async () => {},
            () => false,
        ),
        /repeated/,
    );
    assert.equal(state.current().revision, 1);
    assert.equal(state.current().dynamics.coverage?.endAt, undefined);
});
test("unknown or changed accounts cannot save dynamics", async (context) => {
    let navs = 0;
    context.mock.method(globalThis, "fetch", async (input: string) => {
        if (!input.includes("/nav")) return Response.json(page(1, 8 * day));
        return Response.json(++navs === 3 ? { code: 0, data: { isLogin: true, mid: 2 } } : nav);
    });
    const state = access();
    await assert.rejects(
        refreshDynamics(
            state.store,
            async () => {},
            () => false,
        ),
        /account changed/,
    );
    assert.equal(state.current().revision, 0);
    await assert.rejects(
        refreshDynamics(
            {
                async loadAccountStatus() {
                    return null;
                },
                async applyUpdates() {
                    assert.fail();
                },
            },
            async () => {},
            () => false,
        ),
        /Confirm/,
    );
});
