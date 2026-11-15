import assert from "node:assert/strict";
import { test } from "node:test";
import {
    refreshUpdates,
    type RefreshAccess,
    type RefreshContext,
} from "../../../../integrations/bilibili/controls/refresh.ts";
import { UnknownAccountError } from "../../../../integrations/bilibili/adapters/account-history.ts";

function setup() {
    const messages: string[] = [];
    const errors: string[] = [];
    const access: RefreshAccess = {
        history: {
            loadAccountStatus: async () => null,
            applyUpdates: async () => {
                assert.fail("unexpected write");
            },
        },
        followings: {
            loadAccountStatus: async () => null,
            applyUpdates: async () => {
                assert.fail("unexpected write");
            },
        },
        dynamics: {
            loadAccountStatus: async () => null,
            applyUpdates: async () => {
                assert.fail("unexpected write");
            },
        },
    };
    const context: RefreshContext = {
        stopped: () => false,
        progress: (message) => {
            messages.push(message);
        },
        failed: (error) => {
            errors.push(error);
        },
        changed: async () => {
            assert.fail("unexpected change");
        },
    };
    return { access, context, messages, errors };
}

test("unknown accounts stop the combined refresh before history or later stages can write", async (t) => {
    const fetch = t.mock.method(globalThis, "fetch", async () =>
        Response.json({
            code: 0,
            data: { isLogin: true, mid: 10, uname: "Creator" },
        }),
    );
    const { access, context, messages, errors } = setup();
    await assert.rejects(
        refreshUpdates(access, context, false),
        UnknownAccountError,
    );
    assert.equal(fetch.mock.callCount(), 1);
    assert.deepEqual(messages, ["Refreshing history…"]);
    assert.deepEqual(errors, []);
});

test("ordinary failures are reported and later refresh stages still run", async (t) => {
    const fetch = t.mock.method(globalThis, "fetch", async () => {
        throw new Error("offline");
    });
    const { access, context, messages, errors } = setup();
    await refreshUpdates(access, context, true);
    assert.equal(fetch.mock.callCount(), 3);
    assert.deepEqual(messages, [
        "Refreshing history…",
        "Refreshing followed feeds…",
        "Refreshing dynamics…",
    ]);
    assert.equal(errors.length, 3);
});

test("stopping after a failed stage prevents subsequent refresh stages", async (t) => {
    const fetch = t.mock.method(globalThis, "fetch", async () => {
        throw new Error("offline");
    });
    const { access, context, messages, errors } = setup();
    context.stopped = () => errors.length > 0;
    await refreshUpdates(access, context, false);
    assert.equal(fetch.mock.callCount(), 1);
    assert.deepEqual(messages, ["Refreshing history…"]);
});
