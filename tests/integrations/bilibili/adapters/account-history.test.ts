import assert from "node:assert/strict";
import { test } from "node:test";
import { fetchAccountHistoryPage } from "../../../../integrations/bilibili/adapters/account-history.ts";

const cursor = { max: 123, viewAt: 1700000000, business: "archive" };
const page = { code: 0, data: { list: [], cursor: {} } };

function account(mid: number, uname: string = "Example") {
    return { code: 0, data: { isLogin: true, mid, uname } };
}

test("history is accepted only after matching identity checks surrounding the page request", async (context) => {
    const responses = [account(1), page, account(1, "Renamed")];
    const calls: string[] = [];
    context.mock.method(
        globalThis,
        "fetch",
        async (url: string | URL | Request, options?: RequestInit) => {
            calls.push(String(url));
            assert.equal(options?.credentials, "include");
            assert.equal(options?.cache, "no-store");
            return new Response(JSON.stringify(responses.shift()));
        },
    );
    const result = await fetchAccountHistoryPage(async () => true, cursor, "1");
    assert.deepEqual(result.account, { id: "1", name: "Renamed" });
    assert.equal(result.page.received, 0);
    assert.ok(calls[0]!.endsWith("/nav"));
    assert.equal(new URL(calls[1]!).searchParams.get("max"), "123");
    assert.ok(calls[2]!.endsWith("/nav"));
});

test("account mismatch stops before fetching an older page", async (context) => {
    const mock = context.mock.method(
        globalThis,
        "fetch",
        async () => new Response(JSON.stringify(account(2))),
    );
    await assert.rejects(
        fetchAccountHistoryPage(async () => true, cursor, "1"),
        /account changed/,
    );
    assert.equal(mock.mock.callCount(), 1);
    await assert.rejects(
        fetchAccountHistoryPage(async () => true, cursor),
        /requires.*identity/,
    );
    assert.equal(mock.mock.callCount(), 1);
});

test("account changes and logout during a request reject its history page", async (context) => {
    for (const after of [account(2), { code: -101 }]) {
        const responses = [account(1), page, after];
        const mock = context.mock.method(
            globalThis,
            "fetch",
            async () => new Response(JSON.stringify(responses.shift())),
        );
        await assert.rejects(
            fetchAccountHistoryPage(async () => true),
            /account changed|Sign in/,
        );
        assert.equal(mock.mock.callCount(), 3);
        mock.mock.restore();
    }
});

test("a failed final identity check rejects the page and the same cursor can be retried", async (context) => {
    let responses: unknown[] = [account(1), page, null];
    const mock = context.mock.method(globalThis, "fetch", async () => {
        const payload = responses.shift();
        if (payload === null) throw new TypeError("Network failure");
        return new Response(JSON.stringify(payload));
    });
    await assert.rejects(
        fetchAccountHistoryPage(async () => true, cursor, "1"),
        /Could not reach/,
    );
    responses = [account(1), page, account(1)];
    assert.equal(
        (await fetchAccountHistoryPage(async () => true, cursor, "1")).account
            .id,
        "1",
    );
    assert.equal(mock.mock.callCount(), 6);
});

test("a fresh preview can use another account without an old account's cursor", async (context) => {
    const responses = [account(2), page, account(2)];
    context.mock.method(
        globalThis,
        "fetch",
        async () => new Response(JSON.stringify(responses.shift())),
    );
    assert.equal(
        (await fetchAccountHistoryPage(async () => true)).account.id,
        "2",
    );
});

test("unknown accounts stop before history fetch and confirmation requires a fresh fetch", async (context) => {
    let responses: unknown[] = [account(1)];
    const mock = context.mock.method(
        globalThis,
        "fetch",
        async () => new Response(JSON.stringify(responses.shift())),
    );
    await assert.rejects(
        fetchAccountHistoryPage(async () => false),
        /Confirm this account/,
    );
    assert.equal(mock.mock.callCount(), 1);
    responses = [account(2)];
    await assert.rejects(
        fetchAccountHistoryPage(async (current) => current.id === "1"),
        /Confirm this account/,
    );
    assert.equal(mock.mock.callCount(), 2);
    responses = [account(1), page, account(1)];
    const accepted = await fetchAccountHistoryPage(
        async (current) => current.id === "1",
    );
    assert.equal(accepted.account.id, "1");
    assert.equal(mock.mock.callCount(), 5);
});

test("an account that becomes unknown during the request cannot supply accepted history", async (context) => {
    const responses = [account(1), page, account(1)];
    context.mock.method(
        globalThis,
        "fetch",
        async () => new Response(JSON.stringify(responses.shift())),
    );
    let checks = 0;
    await assert.rejects(
        fetchAccountHistoryPage(async () => ++checks === 1),
        /Confirm this account/,
    );
    assert.equal(checks, 2);
});
