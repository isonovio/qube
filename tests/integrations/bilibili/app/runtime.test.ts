import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";
const root = path.resolve(import.meta.dirname, "../../../..");
const integration = path.join(root, "integrations/bilibili");
test("Bilibili dependencies preserve model, transport, persistence, and application boundaries", async () => {
    const allowed: Record<string, readonly string[]> = {
        "data/models": ["data/models"],
        "data/migrations": ["data/migrations", "data/models"],
        "data/access": ["data/access", "data/models"],
        "data/access/storage": ["data/access", "data/models", "data/updates"],
        "data/reconciliation": ["data/reconciliation", "data/models"],
        "data/updates": ["data"],
        "api/transport": ["api/transport"],
        "api/endpoints": ["api/endpoints", "api/transport", "data/models"],
        "api/adapters": ["api", "data/models"],
        "app/accounts": ["app/accounts", "api", "data/access", "data/models"],
        "app/sync": ["app/sync", "app/accounts", "api", "data/access", "data/models"],
        "app/metadata": ["app/metadata", "data/models"],
        "app/services": ["app/services", "data/models"],
        "data/storage": ["data/storage", "data/models"],
        "app/controls": ["app/controls", "app/services", "app/sync", "app/accounts", "api", "data"],
        "app/presentation": ["app/presentation", "app/controls", "data/models"],
    };
    for (const file of (await readdir(integration, { recursive: true })).filter((file) => file.endsWith(".ts"))) {
        const layer = file.startsWith("data/access/storage/") ? "data/access/storage" : file.split(path.sep).slice(0, 2).join("/");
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
                const prefixes =
                    layer.startsWith("api/") || ["data/models", "data/access", "data/reconciliation"].includes(layer)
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
