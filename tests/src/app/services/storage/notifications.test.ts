import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";

import { createCommitNotifications } from "#src/app/services/storage/notifications.ts";
import type { CommittedUpdate } from "#src/data/library/changes.ts";

function commit(revision: number): CommittedUpdate {
    const empty = { upserts: [], deleted: [] };
    return { revision, items: { ...empty }, feeds: { ...empty }, accounts: { ...empty }, categories: { ...empty } };
}

function stubDocument(context: TestContext): { show(): void } {
    const original = Object.getOwnPropertyDescriptor(globalThis, "document");
    const listeners = new Set<() => void>();
    const document = {
        visibilityState: "visible",
        addEventListener: (_type: string, listener: () => void) => listeners.add(listener),
        removeEventListener: (_type: string, listener: () => void) => listeners.delete(listener),
    };
    Object.defineProperty(globalThis, "document", { configurable: true, value: document });
    context.after(() => {
        if (original) Object.defineProperty(globalThis, "document", original);
        else Reflect.deleteProperty(globalThis, "document");
    });
    return { show: () => listeners.forEach((listener) => listener()) };
}

test("local commits reach every listener as isolated copies, even when one listener throws", (context) => {
    context.mock.method(console, "error", () => {});
    const notifications = createCommitNotifications(async () => ({ revision: async () => 0 }));
    const received: (CommittedUpdate | null)[] = [];
    notifications.subscribe(() => {
        throw new Error("listener failed");
    });
    const unsubscribe = notifications.subscribe((update) => {
        received.push(update);
    });
    const update = commit(1);
    notifications.publish(update);
    assert.deepEqual(received, [update]);
    assert.notEqual(received[0], update);
    unsubscribe();
    notifications.publish(commit(2));
    assert.equal(received.length, 1);
});

test("a revision the dashboard has not seen is reported as a missed commit, once, and only while running", async (context) => {
    const document = stubDocument(context);
    let stored = 0;
    const notifications = createCommitNotifications(async () => ({ revision: async () => stored }));
    const received: (CommittedUpdate | null)[] = [];
    notifications.subscribe((update) => {
        received.push(update);
    });
    notifications.start();
    try {
        notifications.publish(commit(1));
        stored = 1;
        document.show();
        await new Promise((resolve) => setImmediate(resolve));
        assert.equal(received.length, 1);
        stored = 3;
        document.show();
        await new Promise((resolve) => setImmediate(resolve));
        assert.deepEqual(received.slice(1), [null]);
        document.show();
        await new Promise((resolve) => setImmediate(resolve));
        assert.equal(received.length, 2);
        notifications.dispose();
        stored = 4;
        document.show();
        await new Promise((resolve) => setImmediate(resolve));
        assert.equal(received.length, 2);
    } finally {
        notifications.dispose();
    }
});

test("commits from other dashboards are delivered after validation and malformed messages are ignored", async (context) => {
    stubDocument(context);
    const notifications = createCommitNotifications(async () => ({ revision: async () => 0 }));
    const other = new BroadcastChannel("qube:commits");
    context.after(() => other.close());
    notifications.start();
    try {
        const received = new Promise<CommittedUpdate | null>((resolve) => notifications.subscribe(resolve));
        other.postMessage({ revision: "not a number" });
        other.postMessage(commit(5));
        assert.deepEqual(await received, commit(5));
    } finally {
        notifications.dispose();
    }
});
