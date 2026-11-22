import { registerHooks, stripTypeScriptTypes } from "node:module";
import { compileModule } from "svelte/compiler";
import type { Library } from "../../../../src/data/library/library.ts";
import { feedKey } from "../../../../src/data/models/feed.ts";
import { bilibiliUp, createUploadsStatus, type BilibiliFeedRecord } from "../../../../integrations/bilibili/data/models/feed.ts";
import { createLibraryRegistry } from "../../../../src/app/services/library/registry.ts";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";
const root = path.resolve(import.meta.dirname, "../../../..");
const integration = path.join(root, "integrations/bilibili");
test("Bilibili dependencies preserve model, transport, persistence, and application boundaries", async () => {
    const allowed: Record<string, readonly string[]> = {
        "data/models": ["data/models"],
        "data/snapshot": ["data/snapshot", "data/models"],
        "data/queries": ["data/queries", "data/models"],
        "data/migrations": ["data/migrations", "data/models"],
        "data/reconciliation": ["data/reconciliation", "data/models"],
        "data/updates": ["data"],
        "api/transport": ["api/transport"],
        "api/endpoints": ["api/endpoints", "api/transport", "api/schemas", "data/models"],
        "api/schemas": ["api/schemas"],
        "api/adapters": ["api", "data/models"],
        "app/accounts": ["app/accounts", "api", "data/models"],
        "app/sync": ["app/sync", "app/accounts", "api", "data/queries", "data/updates", "data/models"],
        "app/metadata": ["app/metadata", "data/models"],
        "app/services": ["app/services", "data/models"],
        "data/storage": ["data/storage", "data/models"],
        "app/controls": ["app/controls", "app/services", "app/sync", "app/accounts", "api", "data"],
        "app/presentation": ["app/presentation", "app/controls", "data/models"],
    };
    for (const file of (await readdir(integration, { recursive: true })).filter((file) => file.endsWith(".ts"))) {
        const layer = file.split(path.sep).slice(0, 2).join("/");
        if (!(layer in allowed)) continue;
        const source = await readFile(path.join(integration, file), "utf8");
        for (const match of source.matchAll(/(?:from|import)\s+["']([^"']+)["']/g)) {
            const specifier = match[1]!;
            if (!specifier.startsWith(".")) continue;
            const target = path.relative(root, path.resolve(integration, path.dirname(file), specifier));
            if (target.startsWith("integrations/bilibili/")) {
                const dependency = target.slice("integrations/bilibili/".length);
                assert.ok(
                    allowed[layer]!.some((prefix) => dependency.startsWith(prefix + "/")),
                    `${file} imports a higher layer: ${target}`,
                );
            } else {
                assert.ok(
                    !target.startsWith("src/data/storage/") && target !== "src/data/library/access.ts" && target !== "src/app/services/storage/connection.ts",
                    `${file} bypasses the core library: ${target}`,
                );
                const prefixes =
                    layer.startsWith("api/") || ["data/models", "data/reconciliation"].includes(layer)
                        ? ["src/data/models/"]
                        : layer.startsWith("data/")
                          ? ["src/data/"]
                          : ["src/data/", "src/app/contracts/", "src/app/services/"];
                assert.ok(
                    prefixes.some((prefix) => target.startsWith(prefix)),
                    `${file} imports outside its boundary: ${target}`,
                );
            }
        }
    }
});

const hooks = registerHooks({
    load(url, context, nextLoad) {
        const result = nextLoad(url, context);
        if (!url.endsWith(".svelte.ts")) return result;
        return {
            ...result,
            format: "module",
            source: compileModule(stripTypeScriptTypes(String(result.source)), { filename: url.replace(/\.ts$/, ".js"), generate: "server" }).js.code,
        };
    },
});
const { bilibiliIntegration } = await import("../../../../integrations/bilibili/app/runtime.svelte.ts");
hooks.deregister();

test("feed controls use current library state with identity-only inputs and a narrow projected view", () => {
    let record: BilibiliFeedRecord | null = {
        ...bilibiliUp("10", "Creator"),
        status: { followed: true, priority: 2, categoryId: null, metadataFetchedAt: 100, uploads: createUploadsStatus() },
    };
    const identity = record.identity;
    const id = feedKey(identity);
    const library: Library = {
        ready: async () => {},
        item: () => null,
        account: () => null,
        feed: (key) => (key === id ? record : null),
        update: async () => {
            throw new Error("unexpected write");
        },
    };
    const runtime = bilibiliIntegration.create(library);
    try {
        const view = createLibraryRegistry([bilibiliIntegration.library]).projectFeed(record);
        assert.equal("uploads" in view.status, false);
        runtime.openFeed(view.identity);
        function controls() {
            return runtime.feedControls(identity)[0]!.controls;
        }
        function available(id: string) {
            const control = controls().find((control) => control.id === id);
            assert.equal(control?.kind, "action");
            return control?.kind === "action" && control.available;
        }
        assert.equal(available("older"), false);
        record = { ...record, status: { ...record.status, uploads: { ...record.status.uploads, history: { pageSize: 50, nextPage: 2, total: 75, seenIds: [] } } } };
        assert.equal(view.status.itemsLoadState, "not_started");
        assert.equal(available("older"), true);
        record = { ...record, status: { ...record.status, uploads: { ...record.status.uploads, history: { ...record.status.uploads.history!, nextPage: null } } } };
        assert.equal(available("older"), false);
        assert.equal(
            controls().some((control) => control.id === "end"),
            true,
        );
        record = { ...record, status: { ...record.status, followed: false } };
        assert.equal(available("latest"), false);
        runtime.openFeed({ integration: "other", id: "10" });
        assert.deepEqual(runtime.feedControls(identity), []);
        runtime.openFeed(identity);
        record = null;
        assert.deepEqual(runtime.feedControls(identity), []);
        runtime.openFeed(null);
        assert.deepEqual(runtime.feedControls(identity), []);
    } finally {
        runtime.dispose();
    }
});
