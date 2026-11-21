import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";

const root = path.resolve(import.meta.dirname, "../../..");
const integration = path.join(root, "integrations/bilibili");

test("Bilibili dependencies preserve model, transport, persistence, and application boundaries", async () => {
    const allowed: Record<string, readonly string[]> = {
        models: ["models"],
        contracts: ["contracts", "models"],
        apis: ["apis", "contracts", "models"],
        reconciliation: ["reconciliation", "models"],
        adapters: ["adapters", "apis", "contracts", "models", "reconciliation"],
        data: ["data", "contracts", "models", "reconciliation"],
        services: ["services", "contracts", "models"],
        controls: ["controls", "services", "adapters", "data", "contracts", "models"],
        presentation: ["presentation", "controls", "data", "contracts", "models"],
    };
    for (const file of (await readdir(integration, { recursive: true })).filter((file) => file.endsWith(".ts"))) {
        const layer = file.split(path.sep)[0]!;
        if (!(layer in allowed)) continue;
        const source = await readFile(path.join(integration, file), "utf8");
        for (const match of source.matchAll(/(?:from|import)\s+["']([^"']+)["']/g)) {
            const specifier = match[1]!;
            if (!specifier.startsWith(".")) continue;
            const target = path.relative(root, path.resolve(integration, path.dirname(file), specifier));
            if (target.startsWith("integrations/bilibili/")) {
                const dependency = target.slice("integrations/bilibili/".length).split("/")[0]!;
                assert.ok(allowed[layer]!.includes(dependency), `${file} imports a higher layer: ${target}`);
            } else {
                const prefixes = ["models", "contracts", "apis", "reconciliation", "adapters"].includes(layer)
                    ? ["src/data/models/"]
                    : layer === "data"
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
