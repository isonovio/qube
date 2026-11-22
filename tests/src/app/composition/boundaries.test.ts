import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";

const root = path.resolve(import.meta.dirname, "../../../..");

test("data, UI, and integration dependencies respect their architectural boundaries", async () => {
    const files = await readdir(path.join(root, "src"), { recursive: true });
    for (const file of files.filter((file) => /\.(ts|svelte)$/.test(file))) {
        const source = await readFile(path.join(root, "src", file), "utf8");
        for (const match of source.matchAll(/(?:from|import)\s+["']([^"']+)["']/g)) {
            const specifier = match[1]!;
            if (!specifier.startsWith(".") && !specifier.startsWith("#")) continue;
            const target = specifier.startsWith("#") ? specifier.slice(1) : path.relative(root, path.resolve(root, "src", path.dirname(file), specifier));
            if (target.startsWith("integrations/")) assert.equal(file, "app/composition/integrations.ts", `${file} imports concrete integration`);
            if (file.startsWith("app/contracts/"))
                assert.ok(
                    target.startsWith("src/app/contracts/") ||
                        target.startsWith("src/data/models/") ||
                        [
                            "src/data/library/access.ts",
                            "src/app/services/jobs/state.svelte.ts",
                            "src/data/library/record-migration.ts",
                            "src/data/snapshot/library/restore.ts",
                            "src/data/library/library.ts",
                        ].includes(target),
                    `${file} imports an implementation: ${target}`,
                );
            if (file.startsWith("app/services/") || file.startsWith("app/controls/"))
                assert.ok(!target.startsWith("src/app/presentation/") && !target.startsWith("src/app/composition/"), `${file} imports a higher app layer: ${target}`);
            if (["app/services/export/", "app/controls/export/", "app/services/restore/", "app/controls/restore/"].some((prefix) => file.startsWith(prefix)))
                assert.ok(!target.startsWith("src/app/services/backup/") && !target.startsWith("src/app/controls/backup/"), `${file} depends on automatic backup: ${target}`);
            if (file.startsWith("app/services/library/queries/") || file.startsWith("app/services/library/filters/"))
                assert.ok(
                    target.startsWith("src/app/contracts/") ||
                        target.startsWith("src/app/services/library/queries/") ||
                        target.startsWith("src/app/services/library/filters/") ||
                        target.startsWith("src/data/models/") ||
                        target.startsWith("src/data/library/queries/"),
                    `${file} imports a non-query dependency: ${target}`,
                );
            if (file.startsWith("data/")) assert.ok(target.startsWith("src/data/"), `${file} imports outside data: ${target}`);
            if (file.startsWith("data/library/"))
                assert.ok(target.startsWith("src/data/library/") || target.startsWith("src/data/models/"), `${file} imports outside library/models: ${target}`);
            if (file.startsWith("data/library/queries/"))
                assert.ok(
                    target.startsWith("src/data/library/queries/") || target === "src/data/library/collections.ts" || target.startsWith("src/data/models/"),
                    `${file} imports a persistence or mutation dependency: ${target}`,
                );
            for (const layer of ["models", "format", "arithmetic"]) {
                if (!file.startsWith(`data/snapshot/${layer}/`)) continue;
                const allowed = layer === "models" ? ["models"] : layer === "format" ? ["models", "format"] : ["models", "arithmetic"];
                assert.ok(
                    allowed.some((folder) => target.startsWith(`src/data/snapshot/${folder}/`)) || (layer === "arithmetic" && target === "src/data/snapshot/format/checksum.ts"),
                    `${file} imports outside snapshot arithmetic/format: ${target}`,
                );
            }
            if (file.startsWith("data/snapshot/library/"))
                assert.ok(
                    ["src/data/snapshot/", "src/data/library/", "src/data/models/"].some((prefix) => target.startsWith(prefix)),
                    `${file} imports a concrete persistence or filesystem implementation: ${target}`,
                );
            if (file.startsWith("data/filesystem/")) assert.ok(target.startsWith("src/data/filesystem/"), `${file} imports domain logic: ${target}`);
            if (file.startsWith("app/services/backup/flows/"))
                assert.ok(
                    !["worker", "indexeddb"].some((folder) => target.startsWith(`src/app/services/backup/${folder}/`)) &&
                        target !== "src/app/services/backup/directory.ts" &&
                        target !== "src/data/filesystem/directory.ts",
                    `${file} imports a concrete backup implementation: ${target}`,
                );
            if (file.startsWith("data/models/")) assert.ok(target.startsWith("src/data/models/"), `${file} imports outside models: ${target}`);
            if (file.startsWith("ui/")) assert.ok(target.startsWith("src/ui/") || target.startsWith("src/app/contracts/"), `${file} imports implementation: ${target}`);
        }
    }
});
